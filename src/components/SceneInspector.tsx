"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  CameraMovement,
  LensFocal,
  Scene,
  SceneStatus,
  ShotType,
  VisualStyle,
} from "@/lib/types";
import { generateConceptBoardDataUri } from "@/lib/cinemaUtils";

interface SceneInspectorProps {
  scene: Scene | null;
  visualStyle: VisualStyle;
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
  { id: "amber", swatch: "#e5a93c", label: "Tungsten" },
  { id: "slate", swatch: "#6898c8", label: "Twilight" },
  { id: "crimson", swatch: "#d96658", label: "Noir Red" },
  { id: "emerald", swatch: "#4fb389", label: "Emerald" },
  { id: "monochrome", swatch: "#b8b6ae", label: "Mono" },
];

export function SceneInspector({
  scene,
  visualStyle,
  onUpdateScene,
  onNotify,
}: SceneInspectorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [directorNote, setDirectorNote] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  if (!scene) {
    return (
      <aside className="w-full xl:w-[360px] shrink-0 border-t xl:border-t-0 xl:border-l border-white/8 bg-[#101216] p-6 flex items-center justify-center text-center">
        <div className="space-y-2 max-w-[220px]">
          <Camera className="w-6 h-6 text-[#6c707d] mx-auto" />
          <p className="text-xs text-[#9fa3ad]">
            เลือกฉากจากสตอรี่บอร์ดเพื่อแก้ไขมุมกล้อง แสง บทพูด และ AI Prompt
          </p>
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
      onNotify(`อัปเดตภาพเฟรม SC.${String(scene.sceneNumber).padStart(2, "0")} เรียบร้อย`);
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
          `AI Director ปรับแต่งมุมกล้อง SC.${String(scene.sceneNumber).padStart(2, "0")} (${
            data.mode === "gemini" ? "Gemini" : "Studio Engine"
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
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <aside className="w-full xl:w-[372px] shrink-0 border-t xl:border-t-0 xl:border-l border-white/8 bg-[#101216] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#e5a93c]/15 border border-[#e5a93c]/35 text-[11px] font-mono font-semibold text-[#e5a93c]">
            SC.{String(scene.sceneNumber).padStart(2, "0")}
          </span>
          <span className="text-xs font-medium text-[#f3f2ec]">Scene Inspector</span>
        </div>

        <select
          aria-label="Scene status"
          value={scene.status}
          onChange={(e) => onUpdateScene(scene.id, { status: e.target.value as SceneStatus })}
          className="h-7 px-2 rounded bg-[#181b21] border border-white/10 text-[11px] font-mono text-[#d5d7de] focus:outline-none focus:border-[#e5a93c]/60"
        >
          <option value="draft">DRAFT</option>
          <option value="approved">APPROVED</option>
          <option value="locked">LOCKED</option>
        </select>
      </div>

      <div className="p-4 space-y-5">
        {/* Visual Preview & Frame Controls */}
        <div className="space-y-2.5">
          <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewSrc}
              alt={scene.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-7 px-2.5 rounded bg-black/75 hover:bg-black/90 border border-white/15 text-[11px] text-[#f3f2ec] flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
              >
                <ImagePlus className="w-3 h-3 text-[#e5a93c]" />
                <span>Upload Frame</span>
              </button>
              {scene.imageUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateScene(scene.id, { imageUrl: undefined })}
                  title="Switch to Director Concept Board"
                  className="h-7 w-7 rounded bg-black/75 hover:bg-black/90 border border-white/15 text-[#cfd2da] flex items-center justify-center backdrop-blur-xs cursor-pointer"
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

          {/* Concept Board Mood Swatches + AI Assist CTA */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={`Board mood: ${p.label}`}
                  onClick={() => onUpdateScene(scene.id, { paletteSeed: p.id })}
                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                    scene.paletteSeed === p.id
                      ? "border-white scale-110"
                      : "border-white/20 opacity-65 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: p.swatch }}
                />
              ))}
            </div>

            <button
              id="btn-ai-assist-scene"
              type="button"
              onClick={handleAiAssist}
              disabled={isEnhancing}
              className="h-7 px-2.5 rounded-md bg-[#e5a93c]/15 hover:bg-[#e5a93c]/25 border border-[#e5a93c]/40 text-[11px] font-medium text-[#f2bc57] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isEnhancing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{isEnhancing ? "กำลังวิเคราะห์..." : "AI Suggest Shot"}</span>
            </button>
          </div>

          {directorNote && (
            <div className="p-2.5 rounded-lg bg-[#191d25] border border-[#e5a93c]/30 text-[11px] text-[#e8dfcb] leading-relaxed">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#e5a93c] block mb-0.5">
                AI DP Note
              </span>
              {directorNote}
            </div>
          )}
        </div>

        {/* Scene Identity */}
        <div className="space-y-2.5">
          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">Scene Title</span>
            <input
              type="text"
              value={scene.title}
              onChange={(e) => onUpdateScene(scene.id, { title: e.target.value })}
              className="w-full h-8 px-2.5 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Slugline</span>
              <input
                type="text"
                value={scene.slugline}
                onChange={(e) => onUpdateScene(scene.id, { slugline: e.target.value })}
                className="w-full h-8 px-2.5 rounded-md bg-[#161920] border border-white/10 text-[11px] font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Duration (s)</span>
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
                className="w-full h-8 px-2.5 rounded-md bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
              />
            </label>
          </div>
        </div>

        {/* Camera & Cinematography */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8e929e]">
            Cinematography
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Shot Size</span>
              <select
                value={scene.shotType}
                onChange={(e) =>
                  onUpdateScene(scene.id, { shotType: e.target.value as ShotType })
                }
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {SHOT_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Lens</span>
              <select
                value={scene.lens}
                onChange={(e) =>
                  onUpdateScene(scene.id, { lens: e.target.value as LensFocal })
                }
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec]"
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
            <span className="text-[11px] text-[#8e929e] block mb-1">Camera Movement</span>
            <select
              value={scene.cameraMovement}
              onChange={(e) =>
                onUpdateScene(scene.id, {
                  cameraMovement: e.target.value as CameraMovement,
                })
              }
              className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
            >
              {CAMERA_MOVES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">Lighting Mood</span>
            <input
              type="text"
              value={scene.lighting}
              onChange={(e) => onUpdateScene(scene.id, { lighting: e.target.value })}
              className="w-full h-8 px-2.5 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>
        </div>

        {/* Action, Dialogue & Sound */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8e929e]">
            Narrative & Audio
          </div>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">Action / Visual Beat</span>
            <textarea
              rows={3}
              value={scene.action}
              onChange={(e) => onUpdateScene(scene.id, { action: e.target.value })}
              className="w-full p-2.5 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] block mb-1">Dialogue / Voiceover</span>
            <textarea
              rows={2}
              value={scene.dialogue}
              onChange={(e) => onUpdateScene(scene.id, { dialogue: e.target.value })}
              placeholder="CHARACTER&#10;Dialogue line..."
              className="w-full p-2.5 rounded-md bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec] placeholder:text-[#555966] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-[#8e929e] flex items-center gap-1 mb-1">
              <Volume2 className="w-3 h-3 text-[#e5a93c]" />
              <span>Sound / SFX Cue</span>
            </span>
            <input
              type="text"
              value={scene.soundCue}
              onChange={(e) => onUpdateScene(scene.id, { soundCue: e.target.value })}
              className="w-full h-8 px-2.5 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </label>
        </div>

        {/* AI Visual Prompt */}
        <div className="pt-3 border-t border-white/8 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8e929e]">
              AI Video / Frame Prompt
            </span>
            <button
              type="button"
              onClick={copyPrompt}
              className="text-[11px] text-[#9fa3ad] hover:text-[#f3f2ec] flex items-center gap-1 cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3 h-3 text-[#34c77b]" />
                  <span className="text-[#34c77b]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <textarea
            rows={3}
            value={scene.visualPrompt}
            onChange={(e) => onUpdateScene(scene.id, { visualPrompt: e.target.value })}
            className="w-full p-2.5 rounded-md bg-[#0c0e12] border border-white/10 text-[11px] font-mono text-[#d8dadf] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
          />
        </div>
      </div>
    </aside>
  );
}
