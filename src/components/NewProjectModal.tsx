"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { AspectRatio, FrameRate, Project, VisualStyle } from "@/lib/types";
import { scenesToScreenplay } from "@/lib/cinemaUtils";
import {
  ASPECT_RATIO_LABELS,
  GENRE_OPTIONS,
  VISUAL_STYLE_LABELS,
} from "@/lib/thaiLabels";

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (project: Project) => void;
}

const STYLES: VisualStyle[] = [
  "Neo-Noir Tungsten",
  "35mm Kodak Grain",
  "Documentary Natural",
  "Commercial Minimal",
  "Anime Cel Cinema",
  "Monochrome Ink Board",
];

export function NewProjectModal({
  isOpen,
  onClose,
  onCreateProject,
}: NewProjectModalProps) {
  const [title, setTitle] = useState("");
  const [premise, setPremise] = useState("");
  const [genre, setGenre] = useState(GENRE_OPTIONS[0].value);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [fps, setFps] = useState<FrameRate>(24);
  const [visualStyle, setVisualStyle] = useState<VisualStyle>("Neo-Noir Tungsten");
  const [useAiSeed, setUseAiSeed] = useState(true);
  const [language, setLanguage] = useState<"th" | "en">("th");
  const [isGenerating, setIsGenerating] = useState(false);

  const resetAndClose = () => {
    setTitle("");
    setPremise("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const uid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);

    if (useAiSeed && premise.trim()) {
      setIsGenerating(true);
      try {
        const res = await fetch("/api/ai/script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            premise: premise.trim(),
            genre,
            visualStyle,
            sceneCount: 9,
            targetDurationSec: 90,
            language,
          }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.scenes)) {
          const scenes = data.scenes.map((s: Project["scenes"][number], idx: number) => ({
            ...s,
            id: `sc-${uid}-${idx + 1}`,
          }));
          const projectTitle = title.trim() || data.title || "โปรเจกต์ใหม่";
          const newProj: Project = {
            id: `proj-${uid}`,
            title: projectTitle,
            logline: data.logline || premise.trim(),
            genre,
            aspectRatio,
            fps,
            visualStyle,
            scenes,
            scriptContent:
              data.scriptContent ||
              scenesToScreenplay({
                title: projectTitle,
                logline: data.logline || premise,
                scenes,
              }),
            createdAt: now,
            updatedAt: now,
          };
          onCreateProject(newProj);
          resetAndClose();
          return;
        }
      } finally {
        setIsGenerating(false);
      }
    }

    const fallbackTitle = title.trim() || "โปรเจกต์วิดีโอใหม่";
    const starterScenes: Project["scenes"] = [
      {
        id: `sc-${uid}-1`,
        sceneNumber: 1,
        slugline: "EXT. OPENING LOCATION - NIGHT",
        title: "ฉากเปิดเรื่อง",
        action:
          premise.trim() || "ภาพมุมกว้างเปิดบรรยากาศและแนะนำตัวละครหลักของเรื่อง",
        dialogue: "",
        soundCue: "เสียงบรรยากาศเบาๆ",
        visualPrompt: `Establishing shot, ${visualStyle}, cinematic framing, 24mm lens`,
        shotType: "Establishing",
        cameraMovement: "Slow Dolly In",
        lens: "24mm",
        lighting: "แสงสีอบอุ่นนุ่มนวล",
        durationSec: 6,
        paletteSeed: "amber",
        status: "draft",
      },
    ];

    const blankProject: Project = {
      id: `proj-${uid}`,
      title: fallbackTitle,
      logline: premise.trim() || "โปรเจกต์วิดีโอใหม่ใน CineFlow AI Studio",
      genre,
      aspectRatio,
      fps,
      visualStyle,
      scenes: starterScenes,
      scriptContent: scenesToScreenplay({
        title: fallbackTitle,
        logline: premise.trim() || "โปรเจกต์วิดีโอใหม่",
        scenes: starterScenes,
      }),
      createdAt: now,
      updatedAt: now,
    };

    onCreateProject(blankProject);
    resetAndClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#14171d] border border-white/12 shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#f3f2ec]">
              สร้างโปรเจกต์วิดีโอใหม่
            </h2>
            <p className="text-[11px] text-[#8e929e] mt-0.5">
              พิมพ์ไอเดียสั้นๆ แล้วให้ AI ช่วยเขียนบทและแตกฉากให้อัตโนมัติได้เลย
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-md text-[#8e929e] hover:text-white hover:bg-white/8 cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[#cfd2da] block mb-1.5">
              ชื่อโปรเจกต์ (ไม่ใส่ก็ได้ AI ตั้งให้ได้)
            </span>
            <input
              id="input-new-project-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น คาเฟ่กลางสายฝน, โฆษณาน้ำหอม..."
              className="w-full h-9 px-3 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec] placeholder:text-[#5c606d] focus:outline-none focus:border-[#e5a93c]/70"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#cfd2da] block mb-1.5">
              เล่าไอเดียวิดีโอที่อยากสร้าง
            </span>
            <textarea
              id="input-new-project-premise"
              rows={3}
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
              placeholder="เช่น แมวส้มผจญภัยในตลาดกลางคืนกรุงเทพฯ แสงไฟอบอุ่นน่ารัก..."
              className="w-full p-3 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec] placeholder:text-[#5c606d] focus:outline-none focus:border-[#e5a93c]/70 resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] text-[#9fa3ad] block mb-1">แนวเรื่อง</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {GENRE_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#9fa3ad] block mb-1">สไตล์ภาพ AI</span>
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                className="w-full h-8 px-2.5 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {VISUAL_STYLE_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#9fa3ad] block mb-1">สัดส่วนวิดีโอ</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                className="w-full h-8 px-2 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {(["16:9", "9:16", "2.39:1", "1:1"] as AspectRatio[]).map((ar) => (
                  <option key={ar} value={ar}>
                    {ASPECT_RATIO_LABELS[ar]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#9fa3ad] block mb-1">เฟรมเรต</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as FrameRate)}
                className="w-full h-8 px-2 rounded-lg bg-[#0d0f13] border border-white/10 text-xs font-mono text-[#f3f2ec]"
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#9fa3ad] block mb-1">ภาษาบทพูด</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "th" | "en")}
                className="w-full h-8 px-2 rounded-lg bg-[#0d0f13] border border-white/10 text-xs text-[#f3f2ec]"
              >
                <option value="th">ภาษาไทย</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#191d25] border border-white/8 cursor-pointer">
            <input
              type="checkbox"
              checked={useAiSeed}
              onChange={(e) => setUseAiSeed(e.target.checked)}
              className="accent-[#e5a93c] w-4 h-4"
            />
            <div className="text-xs">
              <span className="font-medium text-[#f3f2ec] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#e5a93c]" />
                ให้ AI เขียนบทและแตกเป็น 9 ฉาก (~1.30 นาที) อัตโนมัติ
              </span>
              <span className="text-[11px] text-[#8e929e] block mt-0.5">
                หลังจากนั้นคุณสามารถกดสร้างภาพ AI และเจนเป็นวิดีโอต่อได้ทันที
              </span>
            </div>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#cfd2da] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              id="btn-confirm-create-project"
              type="submit"
              disabled={isGenerating}
              className="h-9 px-4 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-50 text-[#0b0c0e] text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              {isGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isGenerating ? "AI กำลังสร้างฉาก..." : "สร้างโปรเจกต์"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
