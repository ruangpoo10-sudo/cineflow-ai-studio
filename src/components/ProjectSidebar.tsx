"use client";

import React, { useRef, useState } from "react";
import {
  Copy,
  FolderPlus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AspectRatio, FrameRate, Project, VisualStyle } from "@/lib/types";
import {
  formatDurationShort,
  generateConceptBoardDataUri,
  getTotalDuration,
} from "@/lib/cinemaUtils";

interface ProjectSidebarProps {
  projects: Project[];
  activeProjectId: string;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onUpdateProjectMeta: (patch: Partial<Pick<Project, "aspectRatio" | "fps" | "visualStyle" | "genre">>) => void;
  onImportProject: (project: Project) => void;
}

const ASPECT_OPTIONS: AspectRatio[] = ["2.39:1", "16:9", "9:16", "1:1"];
const FPS_OPTIONS: FrameRate[] = [24, 30, 60];
const STYLE_OPTIONS: VisualStyle[] = [
  "Neo-Noir Tungsten",
  "35mm Kodak Grain",
  "Documentary Natural",
  "Commercial Minimal",
  "Anime Cel Cinema",
  "Monochrome Ink Board",
];

export function ProjectSidebar({
  projects,
  activeProjectId,
  isOpenMobile,
  onCloseMobile,
  onSelectProject,
  onOpenNewProject,
  onDuplicateProject,
  onDeleteProject,
  onUpdateProjectMeta,
  onImportProject,
}: ProjectSidebarProps) {
  const [query, setQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.genre.toLowerCase().includes(q) ||
      p.logline.toLowerCase().includes(q)
    );
  });

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Project;
        if (parsed && parsed.title && Array.isArray(parsed.scenes)) {
          onImportProject({
            ...parsed,
            id: `proj-import-${Date.now()}`,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore invalid JSON silently
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-[268px] shrink-0 border-r border-white/8 bg-[#101216] flex flex-col transition-transform duration-200 ${
          isOpenMobile ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Top Projects Header */}
        <div className="p-3.5 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9fa3ad]">
              Projects
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/6 text-[#9fa3ad]">
              {projects.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              id="btn-new-project"
              type="button"
              onClick={onOpenNewProject}
              className="h-7 px-2.5 rounded-md bg-white/7 hover:bg-white/12 border border-white/10 text-[11px] font-medium text-[#f3f2ec] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#e5a93c]" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded text-[#9fa3ad] hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-3 pt-3 pb-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6c707d] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="input-search-projects"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาโปรเจกต์..."
              className="w-full h-8 pl-8 pr-2.5 rounded-md bg-[#161920] border border-white/8 text-xs text-[#f3f2ec] placeholder:text-[#6c707d] focus:outline-none focus:border-[#e5a93c]/60"
            />
          </div>
        </div>

        {/* Project List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1.5">
          {filtered.map((project) => {
            const isActive = project.id === activeProjectId;
            const firstScene = project.scenes[0];
            const thumbSrc =
              firstScene?.imageUrl ||
              (firstScene ? generateConceptBoardDataUri(firstScene) : undefined);
            const dur = formatDurationShort(getTotalDuration(project.scenes));

            return (
              <div
                key={project.id}
                onClick={() => {
                  onSelectProject(project.id);
                  onCloseMobile();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    onSelectProject(project.id);
                    onCloseMobile();
                  }
                }}
                className={`group rounded-lg p-2 cursor-pointer transition-all border ${
                  isActive
                    ? "bg-[#1a1d24] border-[#e5a93c]/50"
                    : "bg-transparent border-transparent hover:bg-white/[0.03] hover:border-white/8"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-14 h-9 rounded overflow-hidden bg-[#0b0c0e] border border-white/10 shrink-0">
                    {thumbSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbSrc}
                        alt={project.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-medium truncate ${
                          isActive ? "text-[#f3f2ec]" : "text-[#cfd2da]"
                        }`}
                      >
                        {project.title}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono text-[#858996]">
                      <span>{project.scenes.length} sc</span>
                      <span>·</span>
                      <span>{dur}</span>
                      <span>·</span>
                      <span>{project.aspectRatio}</span>
                    </div>
                  </div>
                </div>

                {/* Quick hover actions */}
                <div className="mt-1.5 pt-1.5 border-t border-white/6 flex items-center justify-between text-[10px] text-[#858996]">
                  <span className="truncate max-w-[140px]">{project.genre}</span>
                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                    <button
                      type="button"
                      title="Duplicate project"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateProject(project.id);
                      }}
                      className="p-1 rounded hover:bg-white/10 hover:text-[#f3f2ec]"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        title="Delete project"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(project.id);
                        }}
                        className="p-1 rounded hover:bg-[#e05a5a]/20 hover:text-[#e05a5a]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs text-[#6c707d]">
              ไม่พบโปรเจกต์ที่ค้นหา
            </div>
          )}
        </div>

        {/* Active Project Technical Specs */}
        {activeProject && (
          <div className="p-3.5 border-t border-white/8 bg-[#0d0f13] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#9fa3ad]">
                <SlidersHorizontal className="w-3 h-3 text-[#e5a93c]" />
                <span>Camera Specs</span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[10px] text-[#9fa3ad] hover:text-[#f3f2ec] flex items-center gap-1 cursor-pointer"
                title="Import Project JSON"
              >
                <Upload className="w-3 h-3" />
                <span>Import</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-[#7a7e8a] block mb-1">Aspect</span>
                <select
                  aria-label="Project aspect ratio"
                  value={activeProject.aspectRatio}
                  onChange={(e) =>
                    onUpdateProjectMeta({ aspectRatio: e.target.value as AspectRatio })
                  }
                  className="w-full h-7 px-2 rounded bg-[#161920] border border-white/10 text-[11px] font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
                >
                  {ASPECT_OPTIONS.map((ar) => (
                    <option key={ar} value={ar}>
                      {ar}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[10px] text-[#7a7e8a] block mb-1">Frame Rate</span>
                <select
                  aria-label="Project frame rate"
                  value={activeProject.fps}
                  onChange={(e) =>
                    onUpdateProjectMeta({ fps: Number(e.target.value) as FrameRate })
                  }
                  className="w-full h-7 px-2 rounded bg-[#161920] border border-white/10 text-[11px] font-mono text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
                >
                  {FPS_OPTIONS.map((fps) => (
                    <option key={fps} value={fps}>
                      {fps} fps
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-[10px] text-[#7a7e8a] block mb-1">Visual Look / LUT</span>
              <select
                aria-label="Project visual style"
                value={activeProject.visualStyle}
                onChange={(e) =>
                  onUpdateProjectMeta({ visualStyle: e.target.value as VisualStyle })
                }
                className="w-full h-7 px-2 rounded bg-[#161920] border border-white/10 text-[11px] text-[#f3f2ec] focus:outline-none focus:border-[#e5a93c]/60"
              >
                {STYLE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </aside>
    </>
  );
}
