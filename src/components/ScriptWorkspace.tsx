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

interface ScriptWorkspaceProps {
  project: Project;
  onUpdateScript: (scriptContent: string) => void;
  onSyncScenesFromScript: (scenes: Scene[]) => void;
  onApplyGeneratedScript: (payload: {
    title: string;
    logline: string;
    scriptContent: string;
    scenes: Scene[];
    mode: "gemini" | "studio-engine";
  }) => void;
}

const PROMPT_STARTERS = [
  {
    label: "หนังสั้นไซไฟกรุงเทพฯ",
    premise: "นักซ่อมนาฬิกาในกรุงเทพฯ ยุค 2049 ค้นพบนาฬิกาที่สามารถย้อนความทรงจำกลับไปได้เพียง 30 วินาที",
    genre: "Sci-Fi Thriller",
  },
  {
    label: "โฆษณารถ EV มินิมอล",
    premise: "รถยนต์ไฟฟ้าแล่นเงียบผ่านถนนเลียบภูเขายามเช้า ตัดสลับดีเทลงานออกแบบและเสียงธรรมชาติ",
    genre: "Brand Commercial",
  },
  {
    label: "มิวสิกวิดีโออินดี้",
    premise: "คู่รักเดินสวนกันบนสะพานลอยกลางสายฝนในคืนสุดท้ายก่อนย้ายไปอยู่คนละเมือง",
    genre: "Music Video",
  },
];

export function ScriptWorkspace({
  project,
  onUpdateScript,
  onSyncScenesFromScript,
  onApplyGeneratedScript,
}: ScriptWorkspaceProps) {
  const [premise, setPremise] = useState("");
  const [genre, setGenre] = useState(project.genre || "Neo-Noir Drama");
  const [visualStyle, setVisualStyle] = useState<VisualStyle>(project.visualStyle);
  const [sceneCount, setSceneCount] = useState(4);
  const [language, setLanguage] = useState<"th" | "en">("th");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scriptMetrics = useMemo(() => {
    const parsed = parseScreenplayToScenes(project.scriptContent, project.scenes);
    const words = project.scriptContent.trim().split(/\s+/).filter(Boolean).length;
    const estSeconds = parsed.reduce((acc, s) => acc + s.durationSec, 0);
    return { sceneCount: parsed.length, words, estSeconds };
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
      setErrorMsg("กรุณาใส่ไอเดียหรือพล็อตเรื่องก่อนสร้างสคริปต์");
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const res = await fetch("/api/ai/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          premise: premise.trim(),
          genre,
          visualStyle,
          sceneCount,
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
      });
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ API");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col xl:flex-row overflow-hidden">
      {/* Main Screenplay Editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-3 border-b border-white/8 bg-[#0e1014] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] font-mono text-[#9fa3ad]">
            <span>{scriptMetrics.sceneCount} scenes detected</span>
            <span className="text-[#5c606d]">·</span>
            <span>{scriptMetrics.words} words</span>
            <span className="text-[#5c606d]">·</span>
            <span className="text-[#e5a93c]">
              Est. {formatDurationShort(scriptMetrics.estSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-rebuild-script"
              type="button"
              onClick={handleRebuildFromStoryboard}
              className="h-8 px-2.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#cfd2da] flex items-center gap-1.5 cursor-pointer"
              title="Regenerate script text from current storyboard cards"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">From Storyboard</span>
            </button>

            <button
              id="btn-sync-to-storyboard"
              type="button"
              onClick={handleSyncToStoryboard}
              className="h-8 px-3 rounded-md bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              <span>Sync → Storyboard</span>
            </button>
          </div>
        </div>

        {/* Screenplay Paper Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-[#0b0c0e]">
          <div className="max-w-3xl mx-auto">
            <div className="mb-3 flex items-center justify-between text-[11px] text-[#7c808d]">
              <span>
                Format tip: ใช้หัวฉาก <code className="text-[#e5a93c]">INT. / EXT.</code>{" "}
                และบรรทัดมุมกล้อง <code className="text-[#cfd2da]">[Wide | 35mm | Slow Dolly In | 6s]</code>
              </span>
            </div>
            <textarea
              id="textarea-screenplay"
              value={project.scriptContent}
              onChange={(e) => onUpdateScript(e.target.value)}
              spellCheck={false}
              rows={26}
              className="w-full min-h-[540px] p-6 sm:p-8 rounded-xl bg-[#121419] border border-white/10 font-mono text-[13px] leading-7 text-[#ebe9e1] placeholder:text-[#555966] focus:outline-none focus:border-[#e5a93c]/50 shadow-inner"
              placeholder={`SCENE 01 — EXT. BANGKOK STREET - NIGHT\n[Establishing | 24mm | Slow Dolly In | 6s]\n\nRain falls softly across glowing street lamps...`}
            />
          </div>
        </div>
      </div>

      {/* Right AI Script Generator Panel */}
      <aside className="w-full xl:w-[372px] shrink-0 border-t xl:border-t-0 xl:border-l border-white/8 bg-[#101216] p-5 overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <Wand2 className="w-4 h-4 text-[#e5a93c]" />
          <h2 className="text-sm font-semibold text-[#f3f2ec]">AI Script Director</h2>
        </div>
        <p className="text-xs text-[#8e929e] leading-relaxed mb-4">
          พิมพ์ไอเดียเรื่องย่อเพื่อให้ AI เขียนบทภาพยนตร์ แยกซีน มุมกล้อง และสร้างสตอรี่บอร์ดให้ทันที
        </p>

        {/* Starter Chips */}
        <div className="mb-4">
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c808d] block mb-2">
            Quick Concept Starters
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
                className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] text-[#cfd2da] transition-colors cursor-pointer"
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerateAI} className="space-y-3.5">
          <label className="block">
            <span className="text-xs font-medium text-[#cfd2da] block mb-1.5">
              Story Premise / Concept
            </span>
            <textarea
              id="input-ai-script-premise"
              rows={4}
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
              placeholder="เล่าเรื่องย่อ ธีม อารมณ์ หรือข้อความที่อยากสื่อในวิดีโอ..."
              className="w-full p-3 rounded-lg bg-[#161920] border border-white/10 text-xs text-[#f3f2ec] placeholder:text-[#5c606d] leading-relaxed focus:outline-none focus:border-[#e5a93c]/60 resize-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Genre</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                <option value="Neo-Noir Drama">Neo-Noir Drama</option>
                <option value="Sci-Fi Thriller">Sci-Fi Thriller</option>
                <option value="Brand Commercial">Brand Commercial</option>
                <option value="Music Video">Music Video</option>
                <option value="Documentary Short">Documentary Short</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Scenes</span>
              <select
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs font-mono text-[#f3f2ec]"
              >
                <option value={3}>3 scenes</option>
                <option value={4}>4 scenes</option>
                <option value={5}>5 scenes</option>
                <option value={6}>6 scenes</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Visual Look</span>
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                <option value="Neo-Noir Tungsten">Neo-Noir Tungsten</option>
                <option value="35mm Kodak Grain">35mm Kodak Grain</option>
                <option value="Commercial Minimal">Commercial Minimal</option>
                <option value="Documentary Natural">Documentary Natural</option>
                <option value="Anime Cel Cinema">Anime Cel Cinema</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8e929e] block mb-1">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "th" | "en")}
                className="w-full h-8 px-2 rounded-md bg-[#161920] border border-white/10 text-xs text-[#f3f2ec]"
              >
                <option value="th">ภาษาไทย</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-md bg-[#e05a5a]/15 border border-[#e05a5a]/35 text-xs text-[#f2a6a6]">
              {errorMsg}
            </div>
          )}

          <button
            id="btn-generate-ai-script"
            type="submit"
            disabled={isGenerating}
            className="w-full h-9 rounded-lg bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-50 text-[#0b0c0e] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isGenerating
                ? "กำลังเขียนสคริปต์และแตกฉาก..."
                : "Generate Script & Storyboard"}
            </span>
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-white/8 text-[11px] text-[#7c808d] leading-relaxed">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#9fa3ad] block mb-1">
            AI Engine Info
          </span>
          รองรับ <code className="text-[#cfd2da]">GEMINI_API_KEY</code> ใน{" "}
          <code className="text-[#cfd2da]">.env.local</code> สำหรับ Gemini 2.5 Flash
          และมี Studio Cinematic Engine ในตัวสำหรับใช้งานได้ทันทีโดยไม่ต้องตั้งค่าเพิ่มเติม
        </div>
      </aside>
    </div>
  );
}
