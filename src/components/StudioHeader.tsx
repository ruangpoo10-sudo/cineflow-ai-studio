"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Clapperboard,
  Download,
  FileText,
  Film,
  KeyRound,
  LayoutGrid,
  Menu,
  Play,
  Code2,
  ChevronDown,
  Video,
} from "lucide-react";
import { Project, WorkspaceTab } from "@/lib/types";
import { formatDurationShort, getTotalDuration } from "@/lib/cinemaUtils";

interface StudioHeaderProps {
  project: Project;
  activeTab: WorkspaceTab;
  hasHfToken: boolean;
  onTabChange: (tab: WorkspaceTab) => void;
  onOpenApiKeyModal: () => void;
  onOpenVideoStudio: () => void;
  onPlayAnimatic: () => void;
  onExportScreenplay: () => void;
  onExportJson: () => void;
  onToggleSidebar: () => void;
}

export function StudioHeader({
  project,
  activeTab,
  hasHfToken,
  onTabChange,
  onOpenApiKeyModal,
  onOpenVideoStudio,
  onPlayAnimatic,
  onExportScreenplay,
  onExportJson,
  onToggleSidebar,
}: StudioHeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const totalSec = getTotalDuration(project.scenes);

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
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0e1014]/95 backdrop-blur-md px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2.5">
      {/* Left: Brand & Active Project */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          id="btn-toggle-sidebar"
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg bg-white/5 text-[#cfd2da] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="เปิดรายการโปรเจกต์"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#e5a93c]/15 border border-[#e5a93c]/35 flex items-center justify-center text-[#e5a93c]">
            <Clapperboard className="w-4 h-4" />
          </div>
          <div className="hidden sm:flex flex-col leading-none">
            <span className="text-[13px] font-semibold tracking-tight text-[#f3f2ec]">
              CineFlow
            </span>
            <span className="text-[10px] text-[#9fa3ad] mt-0.5">
              สตูดิโอสร้างวิดีโอ AI
            </span>
          </div>
        </div>

        <div className="hidden md:block h-5 w-px bg-white/10 mx-0.5" />

        <div className="min-w-0 flex items-center gap-2">
          <h1 className="text-xs sm:text-sm font-medium text-[#f3f2ec] truncate max-w-[130px] sm:max-w-[210px]">
            {project.title}
          </h1>
          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono text-[#9fa3ad]">
            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/8">
              {project.aspectRatio}
            </span>
            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/8 text-[#e5a93c]">
              {formatDurationShort(totalSec)}
            </span>
          </div>
        </div>
      </div>

      {/* Center: Easy 2-Tab Workflow Switcher */}
      <nav
        aria-label="โหมดการทำงาน"
        className="order-3 sm:order-2 w-full sm:w-auto flex items-center p-1 rounded-xl bg-[#161920] border border-white/8"
      >
        <button
          id="tab-script"
          type="button"
          onClick={() => onTabChange("script")}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            activeTab === "script"
              ? "bg-[#252a34] text-[#f3f2ec] shadow-sm"
              : "text-[#9fa3ad] hover:text-[#f3f2ec]"
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-[#e5a93c]" />
          <span>1. เขียนบท AI</span>
        </button>

        <button
          id="tab-storyboard"
          type="button"
          onClick={() => onTabChange("storyboard")}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            activeTab === "storyboard"
              ? "bg-[#252a34] text-[#f3f2ec] shadow-sm"
              : "text-[#9fa3ad] hover:text-[#f3f2ec]"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[#e5a93c]" />
          <span>2. สตอรี่บอร์ด & ภาพ AI</span>
          <span className="ml-0.5 px-1.5 py-0.2 rounded bg-white/8 text-[10px] font-mono text-[#cfd2da]">
            {project.scenes.length}
          </span>
        </button>
      </nav>

      {/* Right: Key, Preview, Export & Generate Video CTA */}
      <div className="order-2 sm:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          id="btn-open-api-key"
          type="button"
          onClick={onOpenApiKeyModal}
          title="ตั้งค่าคีย์สร้างภาพ AI ฟรี (Hugging Face FLUX)"
          className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
            hasHfToken
              ? "bg-[#34c77b]/12 border-[#34c77b]/40 text-[#5ee09a]"
              : "bg-white/5 hover:bg-white/10 border-white/10 text-[#d5d7de]"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{hasHfToken ? "FLUX พร้อมใช้" : "คีย์ภาพฟรี"}</span>
        </button>

        <button
          id="btn-play-animatic"
          type="button"
          onClick={onPlayAnimatic}
          disabled={project.scenes.length === 0}
          title="ดูพรีวิวพร้อมเสียง"
          className="h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-medium text-[#d5d7de] flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">พรีวิว</span>
        </button>

        <div className="relative" ref={menuRef}>
          <button
            id="btn-export-menu"
            type="button"
            onClick={() => setExportOpen((prev) => !prev)}
            className="h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#d5d7de] flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">ส่งออก</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {exportOpen && (
            <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-56 rounded-xl bg-[#181b21] border border-white/12 shadow-2xl py-1.5 z-50">
              <button
                id="btn-export-screenplay"
                type="button"
                onClick={() => {
                  onExportScreenplay();
                  setExportOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs text-[#e5e6eb] hover:bg-white/6 flex items-center gap-2.5 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-[#e5a93c]" />
                <div>
                  <div className="font-medium">ดาวน์โหลดบท (.md)</div>
                  <div className="text-[10px] text-[#8d919c]">ไฟล์สคริปต์ทั้งหมด</div>
                </div>
              </button>
              <button
                id="btn-export-json"
                type="button"
                onClick={() => {
                  onExportJson();
                  setExportOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs text-[#e5e6eb] hover:bg-white/6 flex items-center gap-2.5 cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5 text-[#9fa3ad]" />
                <div>
                  <div className="font-medium">สำรองโปรเจกต์ (.json)</div>
                  <div className="text-[10px] text-[#8d919c]">เก็บไว้เปิดแก้ไขภายหลัง</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          id="btn-open-video-studio"
          type="button"
          onClick={onOpenVideoStudio}
          disabled={project.scenes.length === 0}
          className="h-8 px-3 sm:px-3.5 rounded-lg bg-[#e5a93c] hover:bg-[#f2bc57] disabled:opacity-40 text-[#0b0c0e] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Video className="w-3.5 h-3.5" />
          <span>3. เจนเป็นวิดีโอ</span>
        </button>
      </div>
    </header>
  );
}
