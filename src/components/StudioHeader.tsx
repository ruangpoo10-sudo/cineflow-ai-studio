"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Clapperboard,
  Download,
  FileText,
  Film,
  LayoutGrid,
  Menu,
  Play,
  Code2,
  ChevronDown,
} from "lucide-react";
import { Project, WorkspaceTab } from "@/lib/types";
import { formatTimecode, getTotalDuration } from "@/lib/cinemaUtils";

interface StudioHeaderProps {
  project: Project;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onPlayAnimatic: () => void;
  onExportScreenplay: () => void;
  onExportJson: () => void;
  onToggleSidebar: () => void;
}

export function StudioHeader({
  project,
  activeTab,
  onTabChange,
  onPlayAnimatic,
  onExportScreenplay,
  onExportJson,
  onToggleSidebar,
}: StudioHeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const totalSec = getTotalDuration(project.scenes);
  const timecode = formatTimecode(totalSec, project.fps);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-white/8 bg-[#0e1014]/95 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3">
      {/* Left: Brand & Active Project */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          id="btn-toggle-sidebar"
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-md text-[#9fa3ad] hover:text-[#f3f2ec] hover:bg-white/6 transition-colors"
          aria-label="Toggle projects sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#e5a93c]/15 border border-[#e5a93c]/35 flex items-center justify-center text-[#e5a93c]">
            <Clapperboard className="w-4 h-4" />
          </div>
          <div className="hidden sm:flex flex-col leading-none">
            <span className="text-[13px] font-semibold tracking-tight text-[#f3f2ec]">
              CineFlow
            </span>
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9fa3ad] mt-0.5">
              AI Studio
            </span>
          </div>
        </div>

        <div className="hidden md:block h-5 w-px bg-white/10 mx-1" />

        <div className="min-w-0 flex items-center gap-2.5">
          <h1 className="text-sm font-medium text-[#f3f2ec] truncate max-w-[150px] sm:max-w-[240px]">
            {project.title}
          </h1>
          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono text-[#9fa3ad]">
            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/8">
              {project.aspectRatio}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/8">
              {project.fps} FPS
            </span>
            <span
              className="px-2 py-0.5 rounded bg-white/5 border border-white/8 text-[#e5a93c]"
              title="Total estimated sequence runtime"
            >
              TC {timecode}
            </span>
          </div>
        </div>
      </div>

      {/* Center: Workspace Switcher */}
      <nav
        aria-label="Studio Workspace"
        className="flex items-center p-1 rounded-lg bg-[#161920] border border-white/8"
      >
        <button
          id="tab-storyboard"
          type="button"
          onClick={() => onTabChange("storyboard")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
            activeTab === "storyboard"
              ? "bg-[#252a34] text-[#f3f2ec] shadow-sm"
              : "text-[#9fa3ad] hover:text-[#f3f2ec]"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Storyboard</span>
          <span className="ml-0.5 text-[10px] font-mono text-[#9fa3ad]">
            {project.scenes.length}
          </span>
        </button>

        <button
          id="tab-script"
          type="button"
          onClick={() => onTabChange("script")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
            activeTab === "script"
              ? "bg-[#252a34] text-[#f3f2ec] shadow-sm"
              : "text-[#9fa3ad] hover:text-[#f3f2ec]"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Script Writer</span>
        </button>
      </nav>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative" ref={menuRef}>
          <button
            id="btn-export-menu"
            type="button"
            onClick={() => setExportOpen((prev) => !prev)}
            className="h-8 px-2.5 sm:px-3 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#d5d7de] flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {exportOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-lg bg-[#181b21] border border-white/12 shadow-2xl py-1 z-50">
              <button
                id="btn-export-screenplay"
                type="button"
                onClick={() => {
                  onExportScreenplay();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-[#e5e6eb] hover:bg-white/6 flex items-center gap-2.5"
              >
                <Film className="w-3.5 h-3.5 text-[#e5a93c]" />
                <div>
                  <div className="font-medium">Screenplay (.md)</div>
                  <div className="text-[10px] text-[#8d919c]">Fountain-ready script</div>
                </div>
              </button>
              <button
                id="btn-export-json"
                type="button"
                onClick={() => {
                  onExportJson();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-[#e5e6eb] hover:bg-white/6 flex items-center gap-2.5"
              >
                <Code2 className="w-3.5 h-3.5 text-[#9fa3ad]" />
                <div>
                  <div className="font-medium">Project Bundle (.json)</div>
                  <div className="text-[10px] text-[#8d919c]">Backup & transfer scenes</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          id="btn-play-animatic"
          type="button"
          onClick={onPlayAnimatic}
          disabled={project.scenes.length === 0}
          className="h-8 px-3 sm:px-3.5 rounded-md bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-40 text-[#0b0c0e] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span className="hidden sm:inline">Play Animatic</span>
        </button>
      </div>
    </header>
  );
}
