"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Captions,
  Mic,
  MicOff,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CameraMovement, Project } from "@/lib/types";
import {
  formatTimecode,
  generateConceptBoardDataUri,
  getAspectCss,
  getSceneStartTimes,
  getTimedSubtitleChunk,
  getTotalDuration,
} from "@/lib/cinemaUtils";
import { CAMERA_MOVE_SHORT, SHOT_TYPE_SHORT } from "@/lib/thaiLabels";
import {
  speakLineInBrowser,
  startLiveSoundtrack,
  stopBrowserSpeech,
} from "@/lib/audioEngine";

interface AnimaticPlayerProps {
  project: Project;
  isOpen: boolean;
  initialSceneIndex?: number;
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
  onClose,
  onOpenVideoStudio,
}: AnimaticPlayerProps) {
  const totalDuration = useMemo(() => getTotalDuration(project.scenes), [project.scenes]);
  const startTimes = useMemo(() => getSceneStartTimes(project.scenes), [project.scenes]);

  const [currentTime, setCurrentTime] = useState(() => startTimes[initialSceneIndex] ?? 0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const soundtrackRef = useRef<{ stop: () => void; setMuted: (muted: boolean) => void } | null>(
    null
  );
  const lastSpokenSceneIdRef = useRef<string | null>(null);

  let activeIdx = 0;
  for (let i = 0; i < startTimes.length; i++) {
    if (currentTime >= startTimes[i]) activeIdx = i;
  }
  const activeScene = project.scenes[activeIdx] ?? project.scenes[0];

  // Manage live Web Audio piano soundtrack while playing
  useEffect(() => {
    if (!isOpen) return;

    if (isPlaying && musicEnabled) {
      if (!soundtrackRef.current) {
        soundtrackRef.current = startLiveSoundtrack(null, 0.28);
      } else {
        soundtrackRef.current.setMuted(false);
      }
    } else if (soundtrackRef.current) {
      soundtrackRef.current.setMuted(true);
    }
  }, [isOpen, isPlaying, musicEnabled]);

  // Cleanup audio & speech on unmount/close
  useEffect(() => {
    return () => {
      soundtrackRef.current?.stop();
      soundtrackRef.current = null;
      stopBrowserSpeech();
    };
  }, []);

  // Speak Thai/English narration automatically when scene changes
  useEffect(() => {
    if (!isOpen || !isPlaying || !voiceEnabled || !activeScene) {
      if (!isPlaying || !voiceEnabled) stopBrowserSpeech();
      return;
    }

    if (lastSpokenSceneIdRef.current !== activeScene.id) {
      lastSpokenSceneIdRef.current = activeScene.id;
      const lineToSpeak = activeScene.dialogue || activeScene.title;
      if (lineToSpeak) {
        speakLineInBrowser(lineToSpeak);
      }
    }
  }, [isOpen, isPlaying, voiceEnabled, activeScene]);

  // Playback timer
  useEffect(() => {
    if (!isOpen || !isPlaying || totalDuration <= 0) return;

    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isPlaying, totalDuration]);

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
    lastSpokenSceneIdRef.current = null;
    stopBrowserSpeech();
    setCurrentTime(startTimes[clamped] ?? 0);
  };

  const togglePlay = () => {
    if (currentTime >= totalDuration - 0.05) {
      lastSpokenSceneIdRef.current = null;
      setCurrentTime(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    if (next && !soundtrackRef.current && isPlaying) {
      soundtrackRef.current = startLiveSoundtrack(null, 0.28);
    }
  };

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
            {formatTimecode(currentTime, project.fps)}
          </span>

          {onOpenVideoStudio && (
            <button
              type="button"
              onClick={() => {
                soundtrackRef.current?.stop();
                stopBrowserSpeech();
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
              stopBrowserSpeech();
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
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div
          className="relative w-full max-w-4xl max-h-[58dvh] bg-black rounded-xl overflow-hidden border border-white/12 shadow-2xl flex items-center justify-center"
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
              animationDuration: `${Math.max(4, activeScene.durationSec)}s`,
              animationTimingFunction: "ease-out",
              animationFillMode: "forwards",
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 pointer-events-none" />

          {/* Top Left Scene HUD */}
          <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] text-[#e8e6df]/95 pointer-events-none">
            <div className="px-2.5 py-0.5 rounded-md bg-black/65 border border-white/10">
              ฉากที่ {activeScene.sceneNumber} — {activeScene.title}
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
            <div className="absolute bottom-4 inset-x-4 sm:inset-x-6 flex flex-col items-center text-center pointer-events-none">
              <div className="max-w-2xl px-4 py-2 rounded-lg bg-black/72 backdrop-blur-xs border border-white/8">
                <p className="text-xs sm:text-sm text-[#f5f3ec] whitespace-pre-line leading-relaxed">
                  {getTimedSubtitleChunk(
                    activeScene.dialogue || activeScene.action,
                    Math.max(
                      0,
                      Math.min(
                        1,
                        (currentTime - (startTimes[activeIdx] ?? 0)) /
                          Math.max(1, activeScene.durationSec)
                      )
                    )
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Audio Status Strip */}
        <div className="mt-3 flex items-center gap-2 text-xs text-[#9fa3ad] max-w-4xl w-full justify-between px-1">
          <div className="flex items-center gap-2 truncate">
            <Volume2 className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
            <span className="truncate text-[11px]">
              {musicEnabled ? "กำลังเล่นดนตรีประกอบ" : "ปิดเสียงดนตรี"}
              {voiceEnabled ? " + เสียงพากย์ภาษาไทย" : ""}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#7c808d] shrink-0">
            {project.aspectRatio}
          </span>
        </div>
      </div>

      {/* Bottom Transport & Controls */}
      <div className="border-t border-white/8 bg-[#0e1014] px-4 sm:px-5 pt-3.5 pb-6 sm:pb-4 space-y-3 shrink-0">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-1 h-8 items-stretch">
            {project.scenes.map((scene, idx) => {
              const widthPct = (scene.durationSec / Math.max(1, totalDuration)) * 100;
              const start = startTimes[idx];
              const progressInScene = Math.max(
                0,
                Math.min(1, (currentTime - start) / Math.max(1, scene.durationSec))
              );
              const isCurrent = idx === activeIdx;

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  style={{ width: `${widthPct}%` }}
                  className={`relative rounded-md overflow-hidden border text-left px-2 flex items-center justify-between transition-colors cursor-pointer ${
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
                    ฉาก {scene.sceneNumber}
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
              {musicEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">ดนตรี</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) stopBrowserSpeech();
                else lastSpokenSceneIdRef.current = null;
              }}
              title={voiceEnabled ? "ปิดเสียงพากย์" : "เปิดเสียงพากย์"}
              className={`h-8 px-2.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
                voiceEnabled
                  ? "bg-[#e5a93c]/15 border-[#e5a93c]/40 text-[#e5a93c]"
                  : "bg-white/5 border-white/10 text-[#9fa3ad]"
              }`}
            >
              {voiceEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">เสียงพากย์</span>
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
