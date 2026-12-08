"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRightCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Project, Scene, VisualStyle } from "@/lib/types";
import {
  formatDurationShort,
  parseScreenplayToScenes,
  scenesToScreenplay,
} from "@/lib/cinemaUtils";
import { GENRE_OPTIONS, VISUAL_STYLE_LABELS } from "@/lib/thaiLabels";

interface ScriptWorkspaceProps {
  project: Project;
  geminiKey?: string;
  onUpdateScript: (scriptContent: string) => void;
  onSyncScenesFromScript: (scenes: Scene[]) => void;
  onApplyGeneratedScript: (payload: {
    title: string;
    logline: string;
    scriptContent: string;
    scenes: Scene[];
    mode: "gemini" | "studio-engine";
    model?: string;
    aiError?: string;
    autoGenerateImages: boolean;
  }) => void;
}

const PROMPT_STARTERS = [
  {
    label: "เรื่องเล่าผี ขับรถกลางคืน",
    premise:
      "เรื่องเล่าผี ข้อห้ามตอนขับรถกลางคืนผ่านถนนสายเปลี่ยวต่างจังหวัด ที่มีคนโบกรถกลางสายฝน",
    genre: "Horror / Ghost Story",
  },
  {
    label: "หนังสั้นไซไฟกรุงเทพฯ",
    premise:
      "นักซ่อมนาฬิกาในกรุงเทพฯ ยุค 2049 ค้นพบนาฬิกาที่สามารถย้อนความทรงจำกลับไปได้เพียง 30 วินาที",
    genre: "Sci-Fi Thriller",
  },
  {
    label: "โฆษณากาแฟพรีเมียม",
    premise:
      "บาริสต้าชงกาแฟดริปยามเช้าท่ามกลางแสงแดดอุ่นๆ โชว์ไอน้ำ กลิ่นหอม และความสงบก่อนเริ่มวันใหม่",
    genre: "Brand Commercial",
  },
  {
    label: "มิวสิกวิดีโออินดี้กลางฝน",
    premise:
      "คู่รักเดินสวนกันบนสะพานลอยกลางสายฝนในคืนสุดท้ายก่อนย้ายไปอยู่คนละเมือง",
    genre: "Music Video",
  },
];

const DURATION_PRESETS = [
  { id: "30", label: "30 วินาที (4 ฉาก — สั้นกระชับ)", seconds: 30, scenes: 4 },
  { id: "60", label: "1 นาที (6 ฉาก — พอดีคำ)", seconds: 60, scenes: 6 },
  { id: "90", label: "1 นาที 30 วินาที (9 ฉาก — แนะนำ)", seconds: 90, scenes: 9 },
  { id: "120", label: "2 นาที (12 ฉาก — หนังสั้นจัดเต็ม)", seconds: 120, scenes: 12 },
];

const STYLE_OPTIONS: VisualStyle[] = [
  "Neo-Noir Tungsten",
  "35mm Kodak Grain",
  "Commercial Minimal",
  "Documentary Natural",
  "Anime Cel Cinema",
];

export function ScriptWorkspace({
  project,
  geminiKey,
  onUpdateScript,
  onSyncScenesFromScript,
  onApplyGeneratedScript,
}: ScriptWorkspaceProps) {
  const [premise, setPremise] = useState("");
  const [genre, setGenre] = useState(project.genre || "Horror / Ghost Story");
  const [visualStyle, setVisualStyle] = useState<VisualStyle>(project.visualStyle);
  const [durationPresetId, setDurationPresetId] = useState("90");
  const [language, setLanguage] = useState<"th" | "en">("th");
  const [autoGenerateImages, setAutoGenerateImages] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedDuration =
    DURATION_PRESETS.find((d) => d.id === durationPresetId) ?? DURATION_PRESETS[2];

  const scriptMetrics = useMemo(() => {
    const parsed = parseScreenplayToScenes(project.scriptContent, project.scenes);
    const estSeconds = parsed.reduce((acc, s) => acc + s.durationSec, 0);
    return { sceneCount: parsed.length, estSeconds };
  }, [project.scriptContent, project.scenes]);

  const handleSyncToStoryboard = () => {
    const parsed = parseScreenplayToScenes(project.scriptContent, project.scenes);
    onSyncScenesFromScript(parsed);
  };

  const handleRebuildFromStoryboard = () => {
    const rebuilt = scenesToScreenplay(project);
    onUpdateScript(rebuilt);
  };

  const handleGenerateAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!premise.trim()) {
      setErrorMsg("กรุณาพิมพ์ไอเดียหรือเรื่องย่อก่อนกดสร้างบทครับ");
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (geminiKey?.trim()) headers["x-gemini-key"] = geminiKey.trim();

      const res = await fetch("/api/ai/script", {
        method: "POST",
        headers,
        body: JSON.stringify({
          premise: premise.trim(),
          genre,
          visualStyle,
          sceneCount: selectedDuration.scenes,
          targetDurationSec: selectedDuration.seconds,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "ไม่สามารถสร้างสคริปต์ได้");
        return;
      }

      const generatedScenes: Scene[] = (data.scenes || []).map(
        (s: Omit<Scene, "id">, idx: number) => ({
          ...s,
          id: `sc-ai-${Date.now()}-${idx + 1}`,
        })
      );

      onApplyGeneratedScript({
        title: data.title || project.title,
        logline: data.logline || project.logline,
        scriptContent: data.scriptContent,
        scenes: generatedScenes,
        mode: data.mode,
        model: data.model,
        aiError: data.aiError,
        autoGenerateImages,
      });
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col xl:flex-row-reverse lg:overflow-y-auto xl:overflow-hidden">
      {/* AI Script Generator Panel (First on mobile for instant usability!) */}
      <aside className="w-full xl:w-[390px] shrink-0 border-b xl:border-b-0 xl:border-l border-white/8 bg-[#101216] p-5 xl:overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <Wand2 className="w-4 h-4 text-[#e5a93c]" />
          <h2 className="text-sm font-semibold text-[#f3f2ec]">ให้ AI ช่วยเขียนบท & แตกฉาก</h2>
        </div>
        <p className="text-xs text-[#8e929e] leading-relaxed mb-4">
          แค่พิมพ์ไอเดียวิดีโอที่อยากทำ AI จะเขียนบท แบ่งฉาก คิดมุมกล้อง และสร้าง Prompt สำหรับสร้างภาพ AI ให้ครบเลย
        </p>

        {/* Starter Chips */}
        <div className="mb-4">
          <span className="text-[11px] text-[#8e929e] block mb-2">
            หรือลองกดเลือกไอเดียตัวอย่าง:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PROMPT_STARTERS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => {
                  setPremise(starter.premise);
                  setGenre(starter.genre);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] text-[#e5e6eb] transition-colors cursor-pointer"
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerateAI} className="space-y-3.5">
          <label className="block">
            <span className="text-xs font-medium text-[#cfd2da] block mb-1.5">
              ไอเดียเรื่องย่อของคุณ
            </span>
            <textarea
              id="input-ai-script-premise"
              rows={4}
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
              placeholder="พิมพ์สิ่งที่อยากเล่า เช่น คลิปแนะนำร้านกาแฟสไตล์ญี่ปุ่น บรรยากาศอบอุ่นยามเช้า..."
              className="w-full p-3 rounded-xl bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] placeholder:text-[#5c606d] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">แนววิดีโอ</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {GENRE_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">ความยาววิดีโอ</span>
              <select
                value={durationPresetId}
                onChange={(e) => setDurationPresetId(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {DURATION_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">สไตล์ภาพ AI</span>
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                {STYLE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {VISUAL_STYLE_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">ภาษาของบท</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "th" | "en")}
                className="w-full h-8 px-2 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                <option value="th">ภาษาไทย</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#161920] border border-white/8 text-xs text-[#e5e6eb] cursor-pointer">
            <input
              type="checkbox"
              checked={autoGenerateImages}
              onChange={(e) => setAutoGenerateImages(e.target.checked)}
              className="accent-[#e5a93c] w-4 h-4"
            />
            <span>สร้างภาพ AI ให้ทุกฉากต่อให้อัตโนมัติทันที</span>
          </label>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-[#e05a5a]/15 border border-[#e05a5a]/35 text-xs text-[#f2a6a6]">
              {errorMsg}
            </div>
          )}

          <button
            id="btn-generate-ai-script"
            type="submit"
            disabled={isGenerating}
            className="w-full h-10 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-50 text-[#0b0c0e] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isGenerating
                ? "AI กำลังเขียนบทและแตกฉาก..."
                : "สร้างบท + แตกฉากด้วย AI"}
            </span>
          </button>
        </form>
      </aside>

      {/* Main Screenplay Editor */}
      <div className="flex-1 min-w-0 flex flex-col xl:overflow-hidden">
        <div className="px-4 sm:px-6 py-3 border-b border-white/8 bg-[#0e1014] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#9fa3ad]">
            <span>พบ {scriptMetrics.sceneCount} ฉาก</span>
            <span className="text-[#5c606d]">·</span>
            <span className="text-[#e5a93c]">
              ความยาวประมาณ {formatDurationShort(scriptMetrics.estSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-rebuild-script"
              type="button"
              onClick={handleRebuildFromStoryboard}
              className="h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#cfd2da] flex items-center gap-1.5 cursor-pointer"
              title="ดึงข้อมูลจากหน้าสตอรี่บอร์ดมาอัปเดตเป็นบท"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ดึงจากสตอรี่บอร์ด</span>
            </button>

            <button
              id="btn-sync-to-storyboard"
              type="button"
              onClick={handleSyncToStoryboard}
              className="h-8 px-3 rounded-lg bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              <span>ส่งไปหน้าสตอรี่บอร์ด →</span>
            </button>
          </div>
        </div>

        <div className="flex-1 xl:overflow-y-auto p-4 sm:p-6 pb-24 xl:pb-6 bg-[#0b0c0e]">
          <div className="max-w-3xl mx-auto">
            <div className="mb-2.5 text-[11px] text-[#7c808d]">
              แก้ไขบทในช่องด้านล่างได้อิสระ เมื่อแก้เสร็จให้กด{" "}
              <span className="text-[#e5a93c]">ส่งไปหน้าสตอรี่บอร์ด</span>{" "}
              เพื่ออัปเดตการ์ดฉากทั้งหมด
            </div>
            <textarea
              id="textarea-screenplay"
              value={project.scriptContent}
              onChange={(e) => onUpdateScript(e.target.value)}
              spellCheck={false}
              rows={22}
              className="w-full min-h-[420px] p-5 sm:p-7 rounded-xl bg-[#121419] border border-white/10 font-mono text-[13px] leading-7 text-[#ebe9e1] placeholder:text-[#555966] focus:outline-none focus:border-[#e5a93c]/50"
              placeholder={`SCENE 01 — EXT. BANGKOK STREET - NIGHT\n[Establishing | 24mm | Slow Dolly In | 6s]\n\nสายฝนโปรยปรายลงบนถนนเยาวราชยามค่ำคืน...`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
