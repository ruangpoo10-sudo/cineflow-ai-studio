"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Captions,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CameraMovement, Project, VoicePresetId } from "@/lib/types";
import {
  formatTimecode,
  generateConceptBoardDataUri,
  getAspectCss,
  getSceneCharacters,
  getTimedSubtitleChunk,
} from "@/lib/cinemaUtils";
import {
  CAMERA_MOVE_SHORT,
  SHOT_TYPE_SHORT,
  VOICE_PRESET_OPTIONS,
} from "@/lib/thaiLabels";
import {
  createAudioContext,
  extractSpokenLine,
  fetchAIVoiceoverAudioBuffer,
  speakLineInBrowser,
  startLiveSoundtrack,
  stopBrowserSpeech,
} from "@/lib/audioEngine";

interface AnimaticPlayerProps {
  project: Project;
  isOpen: boolean;
  initialSceneIndex?: number;
  voicePreset: VoicePresetId;
  geminiKey?: string;
  onVoicePresetChange: (preset: VoicePresetId) => void;
  onClose: () => void;
  onOpenVideoStudio?: () => void;
}

function getCameraAnimationName(movement: CameraMovement): string {
  switch (movement) {
    case "Slow Dolly In":
      return "cam-dolly-in";
    case "Dolly Out":
      return "cam-dolly-out";
    case "Pan Right":
    case "Tracking Shot":
      return "cam-pan-right";
    case "Pan Left":
      return "cam-pan-left";
    case "Crane Up":
      return "cam-crane-up";
    case "Handheld":
      return "cam-handheld";
    default:
      return "none";
  }
}

export function AnimaticPlayer({
  project,
  isOpen,
  initialSceneIndex = 0,
  voicePreset,
  geminiKey,
  onVoicePresetChange,
  onClose,
  onOpenVideoStudio,
}: AnimaticPlayerProps) {
  const safeInitIdx = Math.max(0, Math.min(project.scenes.length - 1, initialSceneIndex));
  const [activeIdx, setActiveIdx] = useState(safeInitIdx);
  const [sceneElapsed, setSceneElapsed] = useState(0);
  const [sceneDurations, setSceneDurations] = useState<number[]>(() =>
    project.scenes.map((s) => Math.max(2, s.durationSec))
  );

  const [isPlaying, setIsPlaying] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceState, setVoiceState] = useState<"idle" | "loading" | "ai" | "browser">("idle");
  const [voiceModel, setVoiceModel] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const sharedAudioCtxRef = useRef<AudioContext | null>(null);
  const soundtrackRef = useRef<{ stop: () => void; setMuted: (muted: boolean) => void } | null>(
    null
  );
  const currentVoiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const cancelBrowserSpeechRef = useRef<(() => void) | null>(null);
  const pauseAfterVoiceTimerRef = useRef<number | null>(null);
  const lastSpokenKeyRef = useRef<string | null>(null);

  // Voice phase controls scene switching so narration NEVER gets cut off mid-sentence
  const voicePhaseRef = useRef<"idle" | "loading" | "speaking" | "done">("idle");
  const [activeVoiceDuration, setActiveVoiceDuration] = useState<number>(0);

  const activeScene = project.scenes[activeIdx] ?? project.scenes[0];

  const effectiveDurations = useMemo(
    () =>
      project.scenes.map((s, idx) =>
        Math.max(2, sceneDurations[idx] ?? s.durationSec)
      ),
    [project.scenes, sceneDurations]
  );

  const totalDuration = useMemo(
    () => effectiveDurations.reduce((sum, d) => sum + d, 0),
    [effectiveDurations]
  );

  const startTimes = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const d of effectiveDurations) {
      starts.push(acc);
      acc += d;
    }
    return starts;
  }, [effectiveDurations]);

  const currentSceneDur = effectiveDurations[activeIdx] ?? activeScene?.durationSec ?? 8;
  const globalCurrentTime = (startTimes[activeIdx] ?? 0) + sceneElapsed;

  const getOrCreateAudioCtx = useCallback(() => {
    if (!sharedAudioCtxRef.current) {
      sharedAudioCtxRef.current = createAudioContext();
    }
    if (sharedAudioCtxRef.current?.state === "suspended") {
      sharedAudioCtxRef.current.resume().catch(() => {});
    }
    return sharedAudioCtxRef.current;
  }, []);

  const stopActiveVoice = useCallback(() => {
    if (pauseAfterVoiceTimerRef.current !== null) {
      window.clearTimeout(pauseAfterVoiceTimerRef.current);
      pauseAfterVoiceTimerRef.current = null;
    }
    if (cancelBrowserSpeechRef.current) {
      cancelBrowserSpeechRef.current();
      cancelBrowserSpeechRef.current = null;
    }
    stopBrowserSpeech();
    if (currentVoiceSourceRef.current) {
      try {
        currentVoiceSourceRef.current.onended = null;
        currentVoiceSourceRef.current.stop();
      } catch {
        // ignore
      }
      currentVoiceSourceRef.current = null;
    }
  }, []);

  const buildCombinedVoicePrompt = useCallback(
    (scenePrompt?: string) => {
      return [scenePrompt?.trim(), project.voiceStylePrompt?.trim()]
        .filter(Boolean)
        .join(" · ");
    },
    [project.voiceStylePrompt]
  );

  // Manage live Web Audio cinema soundtrack (gently ducked so natural voiceover stands out)
  useEffect(() => {
    if (!isOpen) return;

    if (isPlaying && musicEnabled) {
      const ctx = getOrCreateAudioCtx();
      if (!soundtrackRef.current && ctx) {
        soundtrackRef.current = startLiveSoundtrack(ctx, voiceEnabled ? 0.14 : 0.28);
      } else {
        soundtrackRef.current?.setMuted(false);
      }
    } else if (soundtrackRef.current) {
      soundtrackRef.current.setMuted(true);
    }
  }, [isOpen, isPlaying, musicEnabled, voiceEnabled, getOrCreateAudioCtx]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      soundtrackRef.current?.stop();
      soundtrackRef.current = null;
      stopActiveVoice();
      sharedAudioCtxRef.current?.close().catch(() => {});
      sharedAudioCtxRef.current = null;
    };
  }, [stopActiveVoice]);

  // Speak natural Gemini 3.8 AI Thai narration when scene or voice preset changes (with next-scene prefetch)
  useEffect(() => {
    if (!isOpen || !isPlaying || !activeScene) {
      if (!isPlaying) {
        stopActiveVoice();
        lastSpokenKeyRef.current = null;
        voicePhaseRef.current = "idle";
      }
      return;
    }

    if (!voiceEnabled) {
      stopActiveVoice();
      voicePhaseRef.current = "done";
      return;
    }

    const lineToSpeak = extractSpokenLine(activeScene.dialogue || activeScene.title || "");
    if (!lineToSpeak) {
      voicePhaseRef.current = "done";
      return;
    }

    const combinedPrompt = buildCombinedVoicePrompt(activeScene.voicePrompt);
    const spokenKey = `${activeScene.id}::${voicePreset}::${combinedPrompt}`;
    if (lastSpokenKeyRef.current === spokenKey) return;
    lastSpokenKeyRef.current = spokenKey;

    let cancelled = false;
    stopActiveVoice();
    voicePhaseRef.current = "loading";

    const markVoiceFinishedWithPause = () => {
      if (cancelled) return;
      pauseAfterVoiceTimerRef.current = window.setTimeout(() => {
        if (!cancelled) {
          voicePhaseRef.current = "done";
        }
      }, 500);
    };

    const playBrowserFallback = (reason?: string) => {
      if (cancelled) return;
      setVoiceState("browser");
      setVoiceModel(null);
      if (reason) setVoiceError(reason);
      voicePhaseRef.current = "speaking";
      const estimatedSec = Math.max(
        activeScene.durationSec,
        Math.ceil(lineToSpeak.length / 8) + 1.5
      );
      setActiveVoiceDuration(estimatedSec);
      setSceneDurations((prev) => {
        const next = [...prev];
        next[activeIdx] = Math.max(activeScene.durationSec, estimatedSec);
        return next;
      });
      cancelBrowserSpeechRef.current = speakLineInBrowser(lineToSpeak, {
        onEnd: markVoiceFinishedWithPause,
      });
    };

    const playVoice = async () => {
      const ctx = getOrCreateAudioCtx();
      if (!ctx) {
        playBrowserFallback("เบราว์เซอร์ไม่รองรับ Web Audio API");
        return;
      }

      setVoiceState("loading");
      setVoiceError(null);
      setActiveVoiceDuration(0);
      const res = await fetchAIVoiceoverAudioBuffer(ctx, lineToSpeak, {
        voicePreset,
        voicePrompt: combinedPrompt || undefined,
        geminiKey,
      });

      if (cancelled) return;

      if (res.buffer) {
        setVoiceState("ai");
        setVoiceModel(res.model || "gemini-3.8-flash-tts");
        setVoiceError(null);

        const realDur = res.buffer.duration;
        setActiveVoiceDuration(realDur);
        const neededSceneDur = Math.max(
          activeScene.durationSec,
          Math.ceil((realDur + 0.8) * 10) / 10
        );
        setSceneDurations((prev) => {
          const next = [...prev];
          next[activeIdx] = neededSceneDur;
          return next;
        });

        try {
          if (ctx.state === "suspended") await ctx.resume();
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          gain.gain.value = 1.08;
          source.buffer = res.buffer;
          source.connect(gain);
          gain.connect(ctx.destination);
          currentVoiceSourceRef.current = source;
          voicePhaseRef.current = "speaking";
          source.onended = () => {
            if (currentVoiceSourceRef.current === source) {
              currentVoiceSourceRef.current = null;
            }
            markVoiceFinishedWithPause();
          };
          source.start();
        } catch {
          playBrowserFallback("ไม่สามารถเล่นเสียง AI บนอุปกรณ์นี้ได้");
        }

        // Prefetch next scene's natural AI voiceover silently so the next cut has zero wait
        const nextScene = project.scenes[activeIdx + 1];
        if (nextScene) {
          const nextLine = extractSpokenLine(nextScene.dialogue || nextScene.title || "");
          if (nextLine) {
            void fetchAIVoiceoverAudioBuffer(ctx, nextLine, {
              voicePreset,
              voicePrompt: buildCombinedVoicePrompt(nextScene.voicePrompt) || undefined,
              geminiKey,
            });
          }
        }
      } else {
        playBrowserFallback(res.error || "ไม่สามารถเชื่อมต่อ Gemini TTS ได้");
      }
    };

    void playVoice();

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    isPlaying,
    voiceEnabled,
    activeScene,
    activeIdx,
    project.scenes,
    voicePreset,
    geminiKey,
    getOrCreateAudioCtx,
    stopActiveVoice,
    buildCombinedVoicePrompt,
  ]);

  // Scene-aware playback timer: HOLDS while voice is loading or still speaking so sentences NEVER cut off!
  useEffect(() => {
    if (!isOpen || !isPlaying || project.scenes.length === 0) return;

    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;

      // Hold the scene clock while Gemini TTS is fetching so subtitle & motion start right with the voice
      if (voiceEnabled && voicePhaseRef.current === "loading") {
        rafId = requestAnimationFrame(tick);
        return;
      }

      setSceneElapsed((prev) => {
        const next = prev + dt;

        // If narrator is STILL speaking, never cut to the next scene!
        if (voiceEnabled && voicePhaseRef.current === "speaking") {
          return Math.min(next, Math.max(currentSceneDur - 0.05, prev));
        }

        // Advance when scene duration completes (or immediately after voice finished + pause if it ran past base duration)
        const shouldAdvance =
          next >= currentSceneDur ||
          (voiceEnabled &&
            voicePhaseRef.current === "done" &&
            next >= Math.max(1.8, activeScene.durationSec - 0.1));

        if (shouldAdvance) {
          if (activeIdx + 1 < project.scenes.length) {
            lastSpokenKeyRef.current = null;
            voicePhaseRef.current = "idle";
            setActiveIdx(activeIdx + 1);
            return 0;
          } else {
            setIsPlaying(false);
            return currentSceneDur;
          }
        }

        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isOpen,
    isPlaying,
    voiceEnabled,
    activeIdx,
    currentSceneDur,
    activeScene,
    project.scenes.length,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || project.scenes.length === 0 || !activeScene) return null;

  const frameSrc = activeScene.imageUrl || generateConceptBoardDataUri(activeScene);
  const animName = getCameraAnimationName(activeScene.cameraMovement);

  const jumpToScene = (idx: number) => {
    const clamped = Math.max(0, Math.min(project.scenes.length - 1, idx));
    lastSpokenKeyRef.current = null;
    voicePhaseRef.current = "idle";
    stopActiveVoice();
    setActiveIdx(clamped);
    setSceneElapsed(0);
  };

  const togglePlay = () => {
    getOrCreateAudioCtx();
    if (!isPlaying && activeIdx === project.scenes.length - 1 && sceneElapsed >= currentSceneDur - 0.1) {
      lastSpokenKeyRef.current = null;
      voicePhaseRef.current = "idle";
      setActiveIdx(0);
      setSceneElapsed(0);
      setIsPlaying(true);
    } else {
      if (isPlaying) stopActiveVoice();
      lastSpokenKeyRef.current = null;
      setIsPlaying((p) => !p);
    }
  };

  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    if (next && !soundtrackRef.current && isPlaying) {
      const ctx = getOrCreateAudioCtx();
      if (ctx) soundtrackRef.current = startLiveSoundtrack(ctx, voiceEnabled ? 0.14 : 0.28);
    }
  };

  const subtitleSpan =
    voiceEnabled && activeVoiceDuration > 0
      ? activeVoiceDuration
      : currentSceneDur;
  const subtitleProgress = Math.max(0, Math.min(1, sceneElapsed / Math.max(1, subtitleSpan)));

  return (
    <div className="fixed inset-0 z-50 bg-[#07080a]/96 backdrop-blur-md flex flex-col h-dvh">
      {/* Top Cinema Bar */}
      <div className="h-13 px-4 sm:px-5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[#e5a93c] shrink-0">พรีวิว</span>
          <span className="text-xs text-[#9fa3ad]">·</span>
          <span className="text-xs font-medium text-[#f3f2ec] truncate">{project.title}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="font-mono text-[11px] sm:text-xs text-[#e5a93c]">
            {formatTimecode(globalCurrentTime, project.fps)}
          </span>

          {onOpenVideoStudio && (
            <button
              type="button"
              onClick={() => {
                soundtrackRef.current?.stop();
                stopActiveVoice();
                onClose();
                onOpenVideoStudio();
              }}
              className="h-7 px-2.5 rounded-md bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Video className="w-3 h-3" />
              <span>เจนไฟล์วิดีโอ</span>
            </button>
          )}

          <button
            id="btn-close-animatic"
            type="button"
            onClick={() => {
              soundtrackRef.current?.stop();
              stopActiveVoice();
              onClose();
            }}
            className="p-1.5 rounded-md text-[#9fa3ad] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="ปิดหน้าต่างพรีวิว"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Screening Viewport */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto">
        <div
          className="relative w-full max-w-4xl max-h-[52dvh] bg-black rounded-xl overflow-hidden border border-white/12 shadow-2xl flex items-center justify-center shrink-0"
          style={{ aspectRatio: getAspectCss(project.aspectRatio) }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={activeScene.id}
            src={frameSrc}
            alt={activeScene.title}
            className="w-full h-full object-cover"
            style={{
              animationName: isPlaying ? animName : "none",
              animationDuration: `${Math.max(4, currentSceneDur)}s`,
              animationTimingFunction: "ease-out",
              animationFillMode: "forwards",
            }}
          />

          {/* Motion Comic Character PNG Overlays (-10% brightness + custom scale, position & live motion) */}
          {getSceneCharacters(activeScene).map((ch) => {
            const motion = ch.motion || "talk-bounce";
            const animStyle =
              !isPlaying || motion === "none"
                ? undefined
                : motion === "walk-in"
                  ? "char-walk-in 1.4s ease-out forwards, char-idle-breathe 2.6s ease-in-out 1.4s infinite"
                  : motion === "float-ghost"
                    ? "char-float-ghost 2.8s ease-in-out infinite"
                    : motion === "shake-scared"
                      ? "char-shake-scared 0.42s ease-in-out infinite"
                      : motion === "idle-breathe"
                        ? "char-idle-breathe 2.6s ease-in-out infinite"
                        : "char-talk-bounce 0.95s ease-in-out infinite";

            return (
              <div
                key={`${activeScene.id}-${ch.id}`}
                className="absolute pointer-events-none select-none"
                style={{
                  height: `${ch.scalePercent}%`,
                  left: `${ch.xPercent}%`,
                  bottom: `${ch.yPercent}%`,
                  transform: `translateX(-50%)${ch.flipX ? " scaleX(-1)" : ""}`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ch.imageUrl}
                  alt={ch.name}
                  className="h-full w-auto object-contain origin-bottom"
                  style={{
                    filter: "brightness(0.90) drop-shadow(0 8px 14px rgba(0,0,0,0.45))",
                    animation: animStyle,
                  }}
                />
              </div>
            );
          })}

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 pointer-events-none" />

          {/* White Vignette (ขอบฟุ้งสีขาวบางๆ) for Motion Comic Mode */}
          {project.motionComicMode && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at center, rgba(255,255,255,0) 62%, rgba(255,255,255,0.28) 100%)",
              }}
            />
          )}

          {/* Top Left Scene HUD */}
          <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] text-[#e8e6df]/95 pointer-events-none">
            <div className="px-2.5 py-0.5 rounded-md bg-black/65 border border-white/10">
              ฉากที่ {activeScene.sceneNumber}/{project.scenes.length} — {activeScene.title}
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-black/65 border border-white/10">
              <Camera className="w-3 h-3 text-[#e5a93c]" />
              <span>
                {SHOT_TYPE_SHORT[activeScene.shotType]} ·{" "}
                {CAMERA_MOVE_SHORT[activeScene.cameraMovement]}
              </span>
            </div>
          </div>

          {/* Subtitle / Dialogue Overlay */}
          {showSubtitles && (activeScene.dialogue || activeScene.action) && (
            <div
              className={`absolute inset-x-4 sm:inset-x-6 flex flex-col items-center text-center pointer-events-none ${
                project.motionComicMode ? "bottom-10" : "bottom-4"
              }`}
            >
              <div className="max-w-2xl px-4 py-2 rounded-lg bg-black/74 backdrop-blur-xs border border-white/8">
                <p className="text-xs sm:text-sm text-[#f5f3ec] whitespace-pre-line leading-relaxed">
                  {getTimedSubtitleChunk(
                    activeScene.dialogue || activeScene.action,
                    subtitleProgress
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Voice Engine Status, Emotion Direction Prompt & Voice Style Selector */}
        <div className="mt-3 max-w-4xl w-full space-y-1.5 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9fa3ad] justify-between">
            <div className="flex items-center gap-2 min-w-0">
              {voiceState === "loading" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5a93c] shrink-0" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
              )}
              <span className="truncate text-[11px]">
                {!voiceEnabled
                  ? "ปิดเสียงพากย์"
                  : voiceState === "loading"
                    ? "กำลังสร้างเสียงพากย์อารมณ์ธรรมชาติ (Gemini AI)..."
                    : voiceState === "ai"
                      ? `เสียงพากย์ธรรมชาติ (${voiceModel || "Gemini AI"}) · รอพูดจบก่อนเปลี่ยนฉาก`
                      : voiceState === "browser"
                        ? "กำลังใช้เสียงสำรองของอุปกรณ์ (รอพูดจบก่อนเปลี่ยนฉาก)"
                        : "พร้อมเล่นเสียงพากย์ธรรมชาติ"}
              </span>
            </div>

            <select
              aria-label="เลือกโทนเสียงพากย์"
              value={voicePreset}
              onChange={(e) => {
                lastSpokenKeyRef.current = null;
                voicePhaseRef.current = "idle";
                stopActiveVoice();
                setSceneElapsed(0);
                onVoicePresetChange(e.target.value as VoicePresetId);
              }}
              className="h-7 px-2 rounded-md bg-[#161920] border border-white/12 text-[11px] text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            >
              {VOICE_PRESET_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  โทนเสียง: {v.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {activeScene.voicePrompt && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#d8c69b] bg-[#e5a93c]/10 border border-[#e5a93c]/25 rounded-lg px-2.5 py-1.5">
              <Sparkles className="w-3 h-3 text-[#e5a93c] shrink-0" />
              <span className="truncate">
                <strong className="font-medium text-[#f2bc57]">พรอมต์อารมณ์ฉากนี้:</strong>{" "}
                {activeScene.voicePrompt}
              </span>
            </div>
          )}

          {voiceError && voiceState === "browser" && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#f4b3b3] bg-[#e05a5a]/12 border border-[#e05a5a]/30 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Gemini TTS ไม่พร้อมใช้งานชั่วคราว ({voiceError}) จึงสลับเป็นเสียงเครื่องแทน
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Transport & Controls */}
      <div className="border-t border-white/8 bg-[#0e1014] px-4 sm:px-5 pt-3.5 pb-6 sm:pb-4 space-y-3 shrink-0">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-1 h-8 items-stretch">
            {project.scenes.map((scene, idx) => {
              const dur = effectiveDurations[idx];
              const widthPct = (dur / Math.max(1, totalDuration)) * 100;
              const isPast = idx < activeIdx;
              const isCurrent = idx === activeIdx;
              const progressInScene = isPast
                ? 1
                : isCurrent
                  ? Math.max(0, Math.min(1, sceneElapsed / Math.max(1, dur)))
                  : 0;

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  style={{ width: `${widthPct}%` }}
                  className={`relative rounded-md overflow-hidden border text-left px-1.5 flex items-center justify-between transition-colors cursor-pointer ${
                    isCurrent
                      ? "border-[#e5a93c]/70 bg-[#1e2129]"
                      : "border-white/8 bg-[#14171d] hover:bg-[#1a1d25]"
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-[#e5a93c]/20 pointer-events-none"
                    style={{ width: `${progressInScene * 100}%` }}
                  />
                  <span className="relative z-10 text-[10px] text-[#e5e6eb] truncate">
                    {scene.sceneNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transport & Audio Toggles */}
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMusic}
              title={musicEnabled ? "ปิดดนตรี" : "เปิดดนตรี"}
              className={`h-8 px-2.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
                musicEnabled
                  ? "bg-[#e5a93c]/15 border-[#e5a93c]/40 text-[#e5a93c]"
                  : "bg-white/5 border-white/10 text-[#9fa3ad]"
              }`}
            >
              {musicEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">ดนตรี</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) {
                  stopActiveVoice();
                  voicePhaseRef.current = "done";
                } else {
                  lastSpokenKeyRef.current = null;
                  voicePhaseRef.current = "idle";
                }
              }}
              title={voiceEnabled ? "ปิดเสียงพากย์" : "เปิดเสียงพากย์"}
              className={`h-8 px-2.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
                voiceEnabled
                  ? "bg-[#e5a93c]/15 border-[#e5a93c]/40 text-[#e5a93c]"
                  : "bg-white/5 border-white/10 text-[#9fa3ad]"
              }`}
            >
              {voiceEnabled ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">เสียงพากย์ AI</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToScene(activeIdx - 1)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#d5d7de] cursor-pointer"
              aria-label="ฉากก่อนหน้า"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              id="btn-animatic-play-pause"
              type="button"
              onClick={togglePlay}
              className="h-9 px-4 sm:px-5 rounded-lg bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>หยุด</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>เล่น</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => jumpToScene(activeIdx + 1)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#d5d7de] cursor-pointer"
              aria-label="ฉากถัดไป"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSubtitles((s) => !s)}
            className={`h-8 px-2.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
              showSubtitles
                ? "bg-[#e5a93c]/15 border-[#e5a93c]/40 text-[#e5a93c]"
                : "bg-white/5 border-white/10 text-[#9fa3ad]"
            }`}
          >
            <Captions className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ซับไตเติล</span>
          </button>
        </div>
      </div>
    </div>
  );
}
