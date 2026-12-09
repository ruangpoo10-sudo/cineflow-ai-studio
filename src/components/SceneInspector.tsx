"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import {
  CameraMovement,
  CharacterPosition,
  CharacterTransition,
  LensFocal,
  Scene,
  SceneStatus,
  ShotType,
  VisualStyle,
  VoicePresetId,
} from "@/lib/types";
import { generateConceptBoardDataUri } from "@/lib/cinemaUtils";
import {
  createAudioContext,
  fetchAIVoiceoverAudioBuffer,
  speakLineInBrowser,
} from "@/lib/audioEngine";
import {
  CAMERA_MOVE_LABELS,
  MOTION_COMIC_CHARACTERS,
  SCENE_STATUS_LABELS,
  SHOT_TYPE_LABELS,
  VOICE_EMOTION_CHIPS,
} from "@/lib/thaiLabels";

interface SceneInspectorProps {
  scene: Scene | null;
  visualStyle: VisualStyle;
  voicePreset?: VoicePresetId;
  projectVoiceStylePrompt?: string;
  geminiKey?: string;
  isGeneratingImage: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onGenerateImage: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, patch: Partial<Scene>) => void;
  onNotify: (message: string) => void;
}

const SHOT_TYPES: ShotType[] = [
  "Establishing",
  "Wide",
  "Medium",
  "Medium Close-Up",
  "Close-Up",
  "Extreme Close-Up",
  "Over-the-Shoulder",
  "POV",
  "Aerial",
];

const CAMERA_MOVES: CameraMovement[] = [
  "Static",
  "Slow Dolly In",
  "Dolly Out",
  "Tracking Shot",
  "Pan Left",
  "Pan Right",
  "Crane Up",
  "Handheld",
];

const LENSES: LensFocal[] = ["18mm", "24mm", "35mm", "50mm", "85mm", "135mm"];

const PALETTES: { id: Scene["paletteSeed"]; swatch: string; label: string }[] = [
  { id: "amber", swatch: "#e5a93c", label: "โทนอุ่น" },
  { id: "slate", swatch: "#6898c8", label: "โทนฟ้ากลางคืน" },
  { id: "crimson", swatch: "#d96658", label: "โทนแดงดราม่า" },
  { id: "emerald", swatch: "#4fb389", label: "โทนเขียวมรกต" },
  { id: "monochrome", swatch: "#b8b6ae", label: "โทนขาวดำ" },
];

export function SceneInspector({
  scene,
  visualStyle,
  voicePreset = "horror-deep",
  projectVoiceStylePrompt,
  geminiKey,
  isGeneratingImage,
  isOpenMobile,
  onCloseMobile,
  onGenerateImage,
  onUpdateScene,
  onNotify,
}: SceneInspectorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const charFileRef = useRef<HTMLInputElement>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [directorNote, setDirectorNote] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedVoicePrompt, setCopiedVoicePrompt] = useState(false);

  const wrapperClass = isOpenMobile
    ? "fixed inset-0 z-50 bg-[#101216] flex flex-col overflow-y-auto xl:static xl:z-auto xl:w-[380px] xl:shrink-0 xl:border-l xl:border-white/8"
    : "hidden xl:flex xl:w-[380px] xl:shrink-0 xl:border-l xl:border-white/8 bg-[#101216] flex-col overflow-y-auto";

  if (!scene) {
    return (
      <aside className={wrapperClass}>
        <div className="flex-1 p-6 flex items-center justify-center text-center">
          <div className="space-y-2 max-w-[240px]">
            <Camera className="w-6 h-6 text-[#6c707d] mx-auto" />
            <p className="text-xs text-[#9fa3ad]">
              เลือกฉากจากสตอรี่บอร์ดเพื่อสร้างภาพ AI แก้ไขบทพูด หรือปรับมุมกล้อง
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const previewSrc = scene.imageUrl || generateConceptBoardDataUri(scene);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateScene(scene.id, { imageUrl: String(reader.result) });
      onNotify(`อัปโหลดภาพฉากที่ ${scene.sceneNumber} เรียบร้อยแล้ว`);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAiAssist = async () => {
    setIsEnhancing(true);
    setDirectorNote(null);
    try {
      const res = await fetch("/api/ai/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneTitle: scene.title,
          slugline: scene.slugline,
          action: scene.action,
          visualStyle,
          language: "th",
        }),
      });
      const data = await res.json();
      if (res.ok && data.visualPrompt) {
        onUpdateScene(scene.id, {
          visualPrompt: data.visualPrompt,
          shotType: data.shotType || scene.shotType,
          cameraMovement: data.cameraMovement || scene.cameraMovement,
          lens: data.lens || scene.lens,
          lighting: data.lighting || scene.lighting,
          soundCue: data.soundCue || scene.soundCue,
        });
        setDirectorNote(data.directorNotes || null);
        onNotify(
          `AI ปรับมุมกล้องฉากที่ ${scene.sceneNumber} แล้ว (${
            data.mode === "gemini" ? "Gemini AI" : "Studio Engine"
          })`
        );
      }
    } finally {
      setIsEnhancing(false);
    }
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(scene.visualPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1600);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  return (
    <aside className={wrapperClass}>
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 px-4 py-3 border-b border-white/8 bg-[#101216]/95 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#e5a93c]/15 border border-[#e5a93c]/35 text-[11px] font-semibold text-[#e5a93c]">
            ฉากที่ {scene.sceneNumber}
          </span>
          <span className="text-xs font-medium text-[#f3f2ec]">ปรับแต่งฉาก</span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="สถานะฉาก"
            value={scene.status}
            onChange={(e) => onUpdateScene(scene.id, { status: e.target.value as SceneStatus })}
            className="h-7 px-2 rounded-md bg-[#181b21] border border-white/10 text-[11px] text-[#d5d7de] focus:outline-none focus:border-[#e5a93c]/60"
          >
            {(["draft", "approved", "locked"] as SceneStatus[]).map((st) => (
              <option key={st} value={st}>
                {SCENE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onCloseMobile}
            className="xl:hidden p-1.5 rounded-lg bg-white/6 text-[#cfd2da] hover:text-white cursor-pointer"
            aria-label="ปิดหน้าต่างแก้ไขฉาก"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 pb-24 xl:pb-6 space-y-5">
        {/* Visual Preview & Primary AI Image CTA */}
        <div className="space-y-2.5">
          <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewSrc}
              alt={scene.title}
              className="w-full h-full object-cover"
            />

            {scene.characterImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={scene.characterImageUrl}
                alt="ตัวละคร Motion Comic"
                className={`absolute bottom-[8%] h-[62%] w-auto object-contain pointer-events-none ${
                  scene.characterPosition === "left"
                    ? "left-[6%]"
                    : scene.characterPosition === "right"
                      ? "right-[6%]"
                      : "left-1/2 -translate-x-1/2"
                }`}
                style={{ filter: "brightness(0.90)" }}
              />
            )}

            {isGeneratingImage && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-center p-4">
                <Loader2 className="w-6 h-6 animate-spin text-[#e5a93c]" />
                <span className="text-xs font-medium text-[#f3f2ec]">
                  กำลังสร้างภาพ AI ด้วย Gemini...
                </span>
              </div>
            )}

            <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-7 px-2.5 rounded-md bg-black/75 hover:bg-black/90 border border-white/15 text-[11px] text-[#f3f2ec] flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
              >
                <ImagePlus className="w-3 h-3 text-[#e5a93c]" />
                <span>อัปโหลดรูป</span>
              </button>
              {scene.imageUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateScene(scene.id, { imageUrl: undefined })}
                  title="กลับไปใช้ภาพร่างตั้งต้น"
                  className="h-7 w-7 rounded-md bg-black/75 hover:bg-black/90 border border-white/15 text-[#cfd2da] flex items-center justify-center backdrop-blur-xs cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>

          {/* Prominent AI Image Generation + AI Shot Assist Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              id="btn-generate-scene-image"
              type="button"
              onClick={() => onGenerateImage(scene.id)}
              disabled={isGeneratingImage}
              className="h-9 px-3 rounded-lg bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-50 text-[#0b0c0e] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {isGeneratingImage ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>{isGeneratingImage ? "กำลังสร้าง..." : "สร้างภาพ AI"}</span>
            </button>

            <button
              id="btn-ai-assist-scene"
              type="button"
              onClick={handleAiAssist}
              disabled={isEnhancing}
              className="h-9 px-3 rounded-lg bg-white/7 hover:bg-white/12 border border-white/12 text-xs font-medium text-[#f3f2ec] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isEnhancing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5a93c]" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#e5a93c]" />
              )}
              <span>{isEnhancing ? "กำลังคิด..." : "AI แนะนำมุมกล้อง"}</span>
            </button>
          </div>

          {/* Mood Swatches (for concept board fallback) */}
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-[#7c808d]">โทนสีภาพร่าง</span>
            <div className="flex items-center gap-1.5">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.label}
                  onClick={() => onUpdateScene(scene.id, { paletteSeed: p.id })}
                  className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                    scene.paletteSeed === p.id
                      ? "border-white scale-115"
                      : "border-white/20 opacity-65 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: p.swatch }}
                />
              ))}
            </div>
          </div>

          {/* Motion Comic Character PNG Overlay Controls */}
          <div className="p-3 rounded-xl bg-[#151820] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#e5e6eb]">
                ตัวละคร Motion Comic (PNG โปร่งใส)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => charFileRef.current?.click()}
                  className="text-[10px] px-2 py-0.5 rounded bg-white/8 hover:bg-white/15 text-[#f3f2ec] cursor-pointer"
                >
                  อัปโหลด PNG
                </button>
                {scene.characterImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { characterImageUrl: undefined })
                    }
                    className="text-[10px] px-2 py-0.5 rounded bg-[#e05a5a]/15 text-[#f2a6a6] hover:bg-[#e05a5a]/25 cursor-pointer"
                  >
                    นำออก
                  </button>
                )}
              </div>
              <input
                ref={charFileRef}
                type="file"
                accept="image/png,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    onUpdateScene(scene.id, {
                      characterImageUrl: String(reader.result),
                    });
                    onNotify(`ใส่ตัวละคร PNG ในฉากที่ ${scene.sceneNumber} แล้ว`);
                  };
                  reader.readAsDataURL(file);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>

            <div className="space-y-1.5">
              {MOTION_COMIC_CHARACTERS.map((ch) => (
                <div key={ch.id} className="space-y-1">
                  <span className="text-[10px] text-[#9fa3ad] block">{ch.name}</span>
                  <div className="flex flex-wrap gap-1">
                    {ch.expressions.map((exp) => {
                      const active = scene.characterImageUrl === exp.url;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() =>
                            onUpdateScene(scene.id, { characterImageUrl: exp.url })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                            active
                              ? "bg-[#e5a93c]/20 border-[#e5a93c]/60 text-[#f2bc57]"
                              : "bg-[#0d0f14] border-white/10 text-[#b4b8c3] hover:text-white"
                          }`}
                        >
                          {exp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {scene.characterImageUrl && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/8">
                <label className="block">
                  <span className="text-[10px] text-[#8e929e] block mb-1">ตำแหน่ง</span>
                  <select
                    value={scene.characterPosition || "center"}
                    onChange={(e) =>
                      onUpdateScene(scene.id, {
                        characterPosition: e.target.value as CharacterPosition,
                      })
                    }
                    className="w-full h-7 px-2 rounded bg-[#0d0f14] border border-white/10 text-[11px] text-[#f3f2ec]"
                  >
                    <option value="left">ซ้าย</option>
                    <option value="center">กลาง</option>
                    <option value="right">ขวา</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] text-[#8e929e] block mb-1">แอนิเมชันเข้าฉาก</span>
                  <select
                    value={scene.characterTransition || "pop"}
                    onChange={(e) =>
                      onUpdateScene(scene.id, {
                        characterTransition: e.target.value as CharacterTransition,
                      })
                    }
                    className="w-full h-7 px-2 rounded bg-[#0d0f14] border border-white/10 text-[11px] text-[#f3f2ec]"
                  >
                    <option value="pop">Pop-in (เด้งขึ้น)</option>
                    <option value="slide">Slide-in (เลื่อนเข้า)</option>
                  </select>
                </label>
              </div>
            )}
          </div>

          {directorNote && (
            <div className="p-2.5 rounded-lg bg-[#191d25] border border-[#e5a93c]/30 text-[11px] text-[#e8dfcb] leading-relaxed">
              <span className="text-[10px] font-semibold text-[#e5a93c] block mb-0.5">
                คำแนะนำจากผู้กำกับภาพ AI
              </span>
              {directorNote}
            </div>
          )}
        </div>

        {/* AI Visual Prompt (put high up so users can edit before generating AI image!) */}
        <div className="pt-3 border-t border-white/8 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#e5e6eb]">
              คำสั่งสร้างภาพ AI (Prompt)
            </span>
            <button
              type="button"
              onClick={copyPrompt}
              className="text-[11px] text-[#9fa3ad] hover:text-[#f3f2ec] flex items-center gap-1 cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3 h-3 text-[#34c77b]" />
                  <span className="text-[#34c77b]">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>
          </div>
          <textarea
            rows={3}
            value={scene.visualPrompt}
            onChange={(e) => onUpdateScene(scene.id, { visualPrompt: e.target.value })}
            placeholder="พิมพ์คำอธิบายภาพที่อยากให้ AI สร้าง เช่น ชายถือร่มเดินกลางฝนในตลาดกลางคืน แสงไฟสีส้มอบอุ่น..."
            className="w-full p-2.5 rounded-lg bg-[#0c0e12] border border-white/10 text-xs text-[#e5e6eb] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
          />
        </div>

        {/* Scene Identity */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="text-xs font-medium text-[#cfd2da]">ข้อมูลฉาก</div>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">ชื่อฉาก</span>
            <input
              type="text"
              value={scene.title}
              onChange={(e) => onUpdateScene(scene.id, { title: e.target.value })}
              className="w-full h-8 px-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="text-[11px] text-[#8e929e] block mb-1">สถานที่ / ช่วงเวลา</span>
              <input
                type="text"
                value={scene.slugline}
                onChange={(e) => onUpdateScene(scene.id, { slugline: e.target.value })}
                className="w-full h-8 px-2.5 rounded-lg bg-[#161920] border border-white/10 text-[11px] font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">เวลา (วินาที)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={scene.durationSec}
                onChange={(e) =>
                  onUpdateScene(scene.id, {
                    durationSec: Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                  })
                }
                className="w-full h-8 px-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">เหตุการณ์ในฉาก</span>
            <textarea
              rows={2}
              value={scene.action}
              onChange={(e) => onUpdateScene(scene.id, { action: e.target.value })}
              className="w-full p-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </label>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#8e929e]">
                บทพูด / ซับไตเติล (แสดงในวิดีโอ)
              </span>
              <button
                type="button"
                disabled={isPreviewingVoice || !(scene.dialogue || scene.title).trim()}
                onClick={async () => {
                  const text = scene.dialogue || scene.title;
                  if (!text.trim()) return;
                  setIsPreviewingVoice(true);
                  try {
                    const combinedVoicePrompt = [
                      scene.voicePrompt?.trim(),
                      projectVoiceStylePrompt?.trim(),
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    const ctx = createAudioContext();
                    if (ctx) {
                      if (ctx.state === "suspended") await ctx.resume();
                      const res = await fetchAIVoiceoverAudioBuffer(ctx, text, {
                        voicePreset,
                        voicePrompt: combinedVoicePrompt || undefined,
                        geminiKey,
                      });
                      if (res.buffer) {
                        const src = ctx.createBufferSource();
                        src.buffer = res.buffer;
                        src.connect(ctx.destination);
                        src.onended = () => ctx.close().catch(() => {});
                        src.start();
                        onNotify(
                          `กำลังเล่นเสียงพากย์ธรรมชาติ (${res.model || "Gemini AI"})`
                        );
                        return;
                      }
                      ctx.close().catch(() => {});
                      speakLineInBrowser(text);
                      onNotify(
                        res.error
                          ? `เสียง Gemini TTS ไม่พร้อม (${res.error}) — ใช้เสียงเครื่องแทน`
                          : "กำลังเล่นเสียงพากย์สำรองของเครื่อง"
                      );
                      return;
                    }
                    speakLineInBrowser(text);
                    onNotify("กำลังเล่นเสียงพากย์สำรองของเครื่อง");
                  } finally {
                    setIsPreviewingVoice(false);
                  }
                }}
                className="text-[11px] text-[#e5a93c] hover:underline flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                {isPreviewingVoice ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Mic className="w-3 h-3" />
                )}
                <span>{isPreviewingVoice ? "กำลังสร้างเสียง..." : "ฟังเสียงพากย์ฉากนี้"}</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={scene.dialogue}
              onChange={(e) => onUpdateScene(scene.id, { dialogue: e.target.value })}
              placeholder="พิมพ์คำพูดหรือข้อความซับไตเติลของฉากนี้..."
              className="w-full p-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] placeholder:text-[#555966] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </div>

          {/* Dedicated Voice Direction Prompt (พรอมต์กำกับอารมณ์เสียงพากย์) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#e5a93c] flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>พรอมต์กำกับอารมณ์เสียงพากย์ (Voice Prompt)</span>
              </span>
              {scene.voicePrompt?.trim() && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(scene.voicePrompt || "");
                      setCopiedVoicePrompt(true);
                      setTimeout(() => setCopiedVoicePrompt(false), 1600);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[10px] text-[#9fa3ad] hover:text-[#f3f2ec] flex items-center gap-1 cursor-pointer"
                >
                  {copiedVoicePrompt ? (
                    <>
                      <Check className="w-3 h-3 text-[#34c77b]" />
                      <span className="text-[#34c77b]">คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>คัดลอก</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <textarea
              rows={2}
              value={scene.voicePrompt || ""}
              onChange={(e) => onUpdateScene(scene.id, { voicePrompt: e.target.value })}
              placeholder="เช่น กระซิบแผ่วๆ เสียงสั่นเครือ เว้นวรรคชวนลุ้นตอนจบประโยค..."
              className="w-full p-2.5 rounded-lg bg-[#0d1016] border border-[#e5a93c]/25 text-xs text-[#f3f2ec] placeholder:text-[#555966] leading-relaxed focus:outline-none focus:border-[#e5a93c]/70 resize-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {VOICE_EMOTION_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onUpdateScene(scene.id, { voicePrompt: chip.prompt })}
                  className={`px-2 py-1 rounded-md text-[10px] border transition-colors cursor-pointer ${
                    scene.voicePrompt === chip.prompt
                      ? "bg-[#e5a93c]/20 border-[#e5a93c]/60 text-[#f2bc57]"
                      : "bg-[#161920] border-white/10 text-[#b4b8c3] hover:text-[#f3f2ec] hover:border-white/20"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Camera & Movement */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="text-xs font-medium text-[#cfd2da]">มุมกล้องและการเคลื่อนไหว</div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">ขนาดภาพ</span>
              <select
                value={scene.shotType}
                onChange={(e) =>
                  onUpdateScene(scene.id, { shotType: e.target.value as ShotType })
                }
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {SHOT_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {SHOT_TYPE_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">ระยะเลนส์</span>
              <select
                value={scene.lens}
                onChange={(e) =>
                  onUpdateScene(scene.id, { lens: e.target.value as LensFocal })
                }
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec]"
              >
                {LENSES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">
              การเคลื่อนกล้อง (ใช้ตอนเจนวิดีโอ)
            </span>
            <select
              value={scene.cameraMovement}
              onChange={(e) =>
                onUpdateScene(scene.id, {
                  cameraMovement: e.target.value as CameraMovement,
                })
              }
              className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
            >
              {CAMERA_MOVES.map((m) => (
                <option key={m} value={m}>
                  {CAMERA_MOVE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">บรรยากาศแสง</span>
            <input
              type="text"
              value={scene.lighting}
              onChange={(e) => onUpdateScene(scene.id, { lighting: e.target.value })}
              className="w-full h-8 px-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] flex items-center gap-1 mb-1">
              <Volume2 className="w-3 h-3 text-[#e5a93c]" />
              <span>เสียงประกอบ / ดนตรี</span>
            </span>
            <input
              type="text"
              value={scene.soundCue}
              onChange={(e) => onUpdateScene(scene.id, { soundCue: e.target.value })}
              className="w-full h-8 px-2.5 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
