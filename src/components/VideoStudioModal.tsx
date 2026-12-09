"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Mic,
  Music,
  Play,
  RotateCcw,
  Subtitles,
  Video,
  X,
} from "lucide-react";
import { Project, VoicePresetId } from "@/lib/types";
import { formatDurationShort, getAspectCss, getTotalDuration } from "@/lib/cinemaUtils";
import {
  ASPECT_RATIO_LABELS,
  VOICE_EMOTION_CHIPS,
  VOICE_PRESET_OPTIONS,
} from "@/lib/thaiLabels";
import { createAudioContext } from "@/lib/audioEngine";
import { renderStoryboardToVideo, VideoRenderResult } from "@/lib/videoRenderer";

interface VideoStudioModalProps {
  project: Project;
  isOpen: boolean;
  initialSceneIndex?: number;
  voicePreset: VoicePresetId;
  geminiKey?: string;
  onVoicePresetChange: (preset: VoicePresetId) => void;
  onUpdateVoiceStylePrompt?: (prompt: string) => void;
  onClose: () => void;
  onOpenQuickPreview: () => void;
}

export function VideoStudioModal({
  project,
  isOpen,
  initialSceneIndex = 0,
  voicePreset,
  geminiKey,
  onVoicePresetChange,
  onUpdateVoiceStylePrompt,
  onClose,
  onOpenQuickPreview,
}: VideoStudioModalProps) {
  const [scope, setScope] = useState<"all" | "single">("all");
  const [singleIndex, setSingleIndex] = useState(initialSceneIndex);
  const [quality, setQuality] = useState<"720p" | "1080p">("720p");
  const [includeSubtitles, setIncludeSubtitles] = useState(true);
  const [includeAmbientAudio, setIncludeAmbientAudio] = useState(true);
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [motionComicMode, setMotionComicMode] = useState(Boolean(project.motionComicMode));
  const [voiceStylePrompt, setVoiceStylePrompt] = useState(project.voiceStylePrompt || "");

  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, statusText: "" });
  const [result, setResult] = useState<VideoRenderResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  if (!isOpen) return null;

  const targetScenes =
    scope === "all"
      ? project.scenes
      : [project.scenes[Math.min(singleIndex, Math.max(0, project.scenes.length - 1))]].filter(
          Boolean
        );

  const totalSec = getTotalDuration(targetScenes);

  const handleStartRender = async () => {
    if (!canvasRef.current || targetScenes.length === 0) return;

    // Unlock AudioContext synchronously inside user click gesture (required for iOS Safari audio!)
    const unlockedAudioCtx =
      includeAmbientAudio || includeVoiceover ? createAudioContext() : null;
    if (unlockedAudioCtx && unlockedAudioCtx.state === "suspended") {
      await unlockedAudioCtx.resume().catch(() => {});
    }

    if (result?.url) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }

    setErrorMsg(null);
    setIsRendering(true);
    setProgress({ percent: 0, statusText: "กำลังเตรียมภาพ ดนตรี และเสียงพากย์ธรรมชาติ..." });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const rendered = await renderStoryboardToVideo({
        scenes: targetScenes,
        aspectRatio: project.aspectRatio,
        quality,
        includeSubtitles,
        includeAmbientAudio,
        includeVoiceover,
        motionComicMode,
        voicePreset,
        voiceStylePrompt,
        geminiKey,
        audioCtx: unlockedAudioCtx,
        canvas: canvasRef.current,
        signal: controller.signal,
        onProgress: (p) => setProgress({ percent: p.percent, statusText: p.statusText }),
      });
      setResult(rendered);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ไม่สามารถสร้างวิดีโอได้";
      setErrorMsg(msg);
    } finally {
      setIsRendering(false);
      abortRef.current = null;
      unlockedAudioCtx?.close().catch(() => {});
    }
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
    setIsRendering(false);
  };

  const handleDownload = () => {
    if (!result) return;
    const safeName =
      project.title.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-") || "cineflow-video";
    const link = document.createElement("a");
    link.href = result.url;
    link.download = `${safeName}.${result.extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[#13161c] border border-white/12 shadow-2xl overflow-hidden my-4 sm:my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#e5a93c]/15 border border-[#e5a93c]/35 flex items-center justify-center text-[#e5a93c]">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#f3f2ec]">
                เจนเป็นวิดีโอ (พร้อมเสียงและซับไตเติล)
              </h2>
              <p className="text-[11px] text-[#9fa3ad]">
                รวมภาพสตอรี่บอร์ด เอฟเฟกต์กล้อง ดนตรีภาพยนตร์ และเสียงพากย์เป็นไฟล์วิดีโอจริง
              </p>
            </div>
          </div>

          <button
            id="btn-close-video-studio"
            type="button"
            onClick={() => {
              handleCancelRender();
              onClose();
            }}
            className="p-2 rounded-lg text-[#9fa3ad] hover:text-white hover:bg-white/8 cursor-pointer"
            aria-label="ปิดหน้าต่างสร้างวิดีโอ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Preview / Result Viewport */}
          <div className="rounded-xl bg-black border border-white/10 overflow-hidden flex flex-col items-center justify-center min-h-[210px] sm:min-h-[270px] relative">
            {result ? (
              <video
                src={result.url}
                controls
                playsInline
                className="w-full max-h-[380px] object-contain bg-black"
              />
            ) : (
              <>
                <canvas
                  ref={canvasRef}
                  className={`max-w-full max-h-[340px] object-contain ${
                    isRendering ? "block" : "hidden"
                  }`}
                  style={{ aspectRatio: getAspectCss(project.aspectRatio) }}
                />

                {!isRendering && (
                  <div className="p-7 text-center space-y-3 max-w-md">
                    <div className="w-12 h-12 rounded-full bg-[#e5a93c]/12 border border-[#e5a93c]/30 flex items-center justify-center text-[#e5a93c] mx-auto">
                      <Film className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#f3f2ec]">
                        พร้อมสร้างวิดีโอเรื่อง &ldquo;{project.title}&rdquo;
                      </p>
                      <p className="text-xs text-[#9fa3ad] mt-1">
                        {targetScenes.length} ฉาก · ความยาว{" "}
                        {formatDurationShort(totalSec)} ·{" "}
                        {ASPECT_RATIO_LABELS[project.aspectRatio]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenQuickPreview();
                      }}
                      className="text-xs text-[#e5a93c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>หรือกดดูพรีวิวพร้อมเสียงแบบเร็ว (ไม่ต้องรอเรนเดอร์)</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {isRendering && (
              <div className="absolute inset-x-4 bottom-4 p-3 rounded-xl bg-black/80 backdrop-blur-md border border-white/12 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#f3f2ec] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5a93c]" />
                    {progress.statusText}
                  </span>
                  <span className="font-mono text-[#e5a93c]">{progress.percent}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#e5a93c] transition-all duration-150"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {!isRendering && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#181c23] border border-white/8 space-y-2.5">
                <span className="text-xs font-medium text-[#e5e6eb] block">
                  ขอบเขตฉากที่จะสร้าง
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScope("all")}
                    className={`h-8 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                      scope === "all"
                        ? "bg-[#e5a93c]/18 border-[#e5a93c]/60 text-[#f2bc57]"
                        : "bg-[#11141a] border-white/8 text-[#9fa3ad]"
                    }`}
                  >
                    ทั้งเรื่อง ({project.scenes.length} ฉาก)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope("single")}
                    className={`h-8 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                      scope === "single"
                        ? "bg-[#e5a93c]/18 border-[#e5a93c]/60 text-[#f2bc57]"
                        : "bg-[#11141a] border-white/8 text-[#9fa3ad]"
                    }`}
                  >
                    เลือกเฉพาะ 1 ฉาก
                  </button>
                </div>

                {scope === "single" && (
                  <select
                    value={singleIndex}
                    onChange={(e) => setSingleIndex(Number(e.target.value))}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#11141a] border border-white/10 text-xs text-[#f3f2ec]"
                  >
                    {project.scenes.map((sc, i) => (
                      <option key={sc.id} value={i}>
                        ฉากที่ {sc.sceneNumber}: {sc.title} ({sc.durationSec} วิ)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#181c23] border border-white/8 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#e5e6eb]">เสียงและซับไตเติล</span>
                  <select
                    aria-label="ความคมชัดวิดีโอ"
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as "720p" | "1080p")}
                    className="h-7 px-2 rounded bg-[#11141a] border border-white/10 text-[11px] font-mono text-[#f3f2ec]"
                  >
                    <option value="720p">HD 720p (เร็ว)</option>
                    <option value="1080p">Full HD 1080p</option>
                  </select>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-2 pt-0.5">
                  <label className="flex items-center gap-1.5 text-xs text-[#cfd2da] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAmbientAudio}
                      onChange={(e) => setIncludeAmbientAudio(e.target.checked)}
                      className="accent-[#e5a93c] w-4 h-4"
                    />
                    <Music className="w-3.5 h-3.5 text-[#e5a93c]" />
                    <span>ดนตรีเปียโน</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-[#cfd2da] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVoiceover}
                      onChange={(e) => setIncludeVoiceover(e.target.checked)}
                      className="accent-[#e5a93c] w-4 h-4"
                    />
                    <Mic className="w-3.5 h-3.5 text-[#e5a93c]" />
                    <span>เสียงพากย์ AI</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-[#cfd2da] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSubtitles}
                      onChange={(e) => setIncludeSubtitles(e.target.checked)}
                      className="accent-[#e5a93c] w-4 h-4"
                    />
                    <Subtitles className="w-3.5 h-3.5 text-[#e5a93c]" />
                    <span>ซับไตเติล</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-[#cfd2da] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={motionComicMode}
                      onChange={(e) => setMotionComicMode(e.target.checked)}
                      className="accent-[#e5a93c] w-4 h-4"
                    />
                    <span>โหมด Motion Comic (White Vignette + ซับ TikTok)</span>
                  </label>
                </div>

                {includeVoiceover && (
                  <div className="pt-1 space-y-2">
                    <label className="block">
                      <span className="text-[10px] text-[#8e929e] block mb-1">
                        โทนเสียงนักพากย์ AI (ธรรมชาติ)
                      </span>
                      <select
                        aria-label="เลือกโทนเสียงนักพากย์ AI"
                        value={voicePreset}
                        onChange={(e) =>
                          onVoicePresetChange(e.target.value as VoicePresetId)
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#11141a] border border-white/10 text-xs text-[#f3f2ec]"
                      >
                        {VOICE_PRESET_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[10px] text-[#e5a93c] block mb-1">
                        พรอมต์กำกับอารมณ์เสียงพากย์รวม (ใช้เสริมกับพรอมต์รายฉาก)
                      </span>
                      <textarea
                        rows={2}
                        value={voiceStylePrompt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVoiceStylePrompt(val);
                          onUpdateVoiceStylePrompt?.(val);
                        }}
                        placeholder="เช่น เล่าด้วยน้ำเสียงลุ้นระทึก กระซิบเบาๆ ช้าลงตรงจุดพีค มีอารมณ์ตามเนื้อเรื่อง..."
                        className="w-full p-2 rounded-lg bg-[#11141a] border border-[#e5a93c]/25 text-[11px] text-[#f3f2ec] placeholder:text-[#5c606d] leading-relaxed focus:outline-none focus:border-[#e5a93c]/65 resize-none"
                      />
                    </label>

                    <div className="flex flex-wrap gap-1">
                      {VOICE_EMOTION_CHIPS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => {
                            setVoiceStylePrompt(chip.prompt);
                            onUpdateVoiceStylePrompt?.(chip.prompt);
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                            voiceStylePrompt === chip.prompt
                              ? "bg-[#e5a93c]/20 border-[#e5a93c]/60 text-[#f2bc57]"
                              : "bg-[#11141a] border-white/10 text-[#a5a9b5] hover:text-white"
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#e05a5a]/15 border border-[#e05a5a]/35 text-xs text-[#f2a6a6]">
              {errorMsg}
            </div>
          )}

          {result?.voiceError && includeVoiceover && (
            <div className="p-2.5 rounded-lg bg-[#e05a5a]/12 border border-[#e05a5a]/30 text-[11px] text-[#f2b1b1]">
              หมายเหตุ: สร้างเสียงพากย์ Gemini TTS ไม่สำเร็จ ({result.voiceError}) — วิดีโอนี้จึงมีเฉพาะดนตรีและซับไตเติล
            </div>
          )}

          {/* Action Bar */}
          <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-[#8e929e]">
              {result ? (
                <span className="text-[#34c77b] flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  เสร็จแล้ว (.{result.extension.toUpperCase()})
                  {result.hasVoiceover
                    ? ` · มีเสียงพากย์ธรรมชาติ (${result.voiceModel || "Gemini AI"}) + ดนตรี`
                    : result.hasMusic
                      ? " · มีดนตรีประกอบแล้ว (เปิดเสียงมือถือเพื่อฟัง)"
                      : ""}
                </span>
              ) : (
                <span>ระบบจะปรับความยาวแต่ละฉากให้อัตโนมัติเพื่อให้พูดจบครบทุกประโยค</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isRendering ? (
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="h-10 px-4 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-medium text-[#f3f2ec] cursor-pointer"
                >
                  ยกเลิก
                </button>
              ) : result ? (
                <>
                  <button
                    type="button"
                    onClick={handleStartRender}
                    className="h-10 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-medium text-[#f3f2ec] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>สร้างใหม่</span>
                  </button>
                  <button
                    id="btn-download-rendered-video"
                    type="button"
                    onClick={handleDownload}
                    className="h-10 px-5 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ดาวน์โหลดวิดีโอ (.{result.extension})</span>
                  </button>
                </>
              ) : (
                <button
                  id="btn-start-render-video"
                  type="button"
                  onClick={handleStartRender}
                  disabled={targetScenes.length === 0}
                  className="h-10 px-5 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-40 text-[#0b0c0e] text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>เริ่มเจนวิดีโอ ({formatDurationShort(totalSec)})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
