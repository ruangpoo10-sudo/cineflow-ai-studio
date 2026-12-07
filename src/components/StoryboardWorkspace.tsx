"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Film,
  LayoutGrid,
  Play,
  Plus,
  Rows3,
  Trash2,
} from "lucide-react";
import { Project, Scene, SceneStatus } from "@/lib/types";
import {
  formatDurationShort,
  formatTimecode,
  generateConceptBoardDataUri,
  getSceneStartTimes,
  getTotalDuration,
} from "@/lib/cinemaUtils";

interface StoryboardWorkspaceProps {
  project: Project;
  selectedSceneId: string | null;
  onSelectScene: (id: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onMoveScene: (id: string, direction: "left" | "right") => void;
  onPlayFromScene: (sceneIndex: number) => void;
  onUpdateProjectLogline: (logline: string) => void;
}

const STATUS_DOT: Record<SceneStatus, string> = {
  locked: "bg-[#34c77b]",
  approved: "bg-[#e5a93c]",
  draft: "bg-[#7f8594]",
};

export function StoryboardWorkspace({
  project,
  selectedSceneId,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onPlayFromScene,
  onUpdateProjectLogline,
}: StoryboardWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | SceneStatus>("all");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");

  const startTimes = getSceneStartTimes(project.scenes);
  const totalSec = getTotalDuration(project.scenes);

  const visibleScenes = project.scenes.filter((scene) =>
    statusFilter === "all" ? true : scene.status === statusFilter
  );

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
      {/* Top Storyboard Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-white/8 bg-[#0e1014] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <input
              aria-label="Project logline"
              type="text"
              value={project.logline}
              onChange={(e) => onUpdateProjectLogline(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-[13px] text-[#c5c8d1] hover:text-[#f3f2ec] focus:text-[#f3f2ec] focus:outline-none truncate"
              placeholder="Add project logline or director brief..."
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Status Filter */}
            <div className="hidden sm:flex items-center p-0.5 rounded-md bg-[#161920] border border-white/8 text-[11px]">
              {(["all", "locked", "approved", "draft"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2 py-1 rounded capitalize transition-colors cursor-pointer ${
                    statusFilter === status
                      ? "bg-[#252a34] text-[#f3f2ec]"
                      : "text-[#8e929e] hover:text-[#d5d7de]"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* Layout Toggle */}
            <div className="flex items-center p-0.5 rounded-md bg-[#161920] border border-white/8">
              <button
                type="button"
                onClick={() => setViewLayout("grid")}
                className={`p-1.5 rounded cursor-pointer ${
                  viewLayout === "grid"
                    ? "bg-[#252a34] text-[#f3f2ec]"
                    : "text-[#8e929e] hover:text-white"
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewLayout("list")}
                className={`p-1.5 rounded cursor-pointer ${
                  viewLayout === "list"
                    ? "bg-[#252a34] text-[#f3f2ec]"
                    : "text-[#8e929e] hover:text-white"
                }`}
                aria-label="Shot list view"
              >
                <Rows3 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              id="btn-add-scene"
              type="button"
              onClick={onAddScene}
              className="h-8 px-3 rounded-md bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-medium text-[#f3f2ec] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#e5a93c]" />
              <span>Add Scene</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Storyboard Grid / Shot List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {visibleScenes.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3">
            <Film className="w-8 h-8 text-[#5c606d]" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#cfd2da]">ยังไม่มีฉากในตัวกรองนี้</p>
              <p className="text-xs text-[#7c808d]">
                เพิ่มฉากใหม่หรือใช้ AI Script Writer เพื่อสร้างสตอรี่บอร์ดอัตโนมัติ
              </p>
            </div>
            <button
              type="button"
              onClick={onAddScene}
              className="h-8 px-3.5 rounded-md bg-[#e5a93c] text-[#0b0c0e] text-xs font-semibold cursor-pointer"
            >
              + เพิ่มฉากแรก
            </button>
          </div>
        ) : viewLayout === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
            {visibleScenes.map((scene) => {
              const realIdx = project.scenes.findIndex((s) => s.id === scene.id);
              const isSelected = scene.id === selectedSceneId;
              const imgSrc = scene.imageUrl || generateConceptBoardDataUri(scene);
              const startTc = formatTimecode(startTimes[realIdx] ?? 0, project.fps);

              return (
                <article
                  key={scene.id}
                  onClick={() => onSelectScene(scene.id)}
                  className={`group rounded-xl overflow-hidden cursor-pointer flex flex-col ${
                    isSelected ? "studio-card-active" : "studio-card"
                  }`}
                >
                  {/* Visual Frame */}
                  <div className="relative aspect-video bg-black overflow-hidden border-b border-white/8">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={scene.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />

                    {/* Subtle top/bottom frame readability scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/40 pointer-events-none" />

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-black/75 backdrop-blur-xs border border-white/12 text-[11px] font-mono font-semibold text-[#f3f2ec]">
                        SC.{String(scene.sceneNumber).padStart(2, "0")}
                      </span>
                      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/75 backdrop-blur-xs border border-white/12 text-[10px] font-mono text-[#d5d7de]">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[scene.status]}`} />
                        <span>{scene.durationSec}s</span>
                      </div>
                    </div>

                    {/* Bottom frame shot metadata & hover controls */}
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-[#e5e6eb]/90 bg-black/65 px-2 py-0.5 rounded border border-white/10 truncate">
                        {scene.shotType} · {scene.lens} · {scene.cameraMovement}
                      </span>

                      <div
                        className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title="Play animatic from this scene"
                          onClick={() => onPlayFromScene(realIdx)}
                          className="w-6 h-6 rounded bg-[#e5a93c] text-[#0b0c0e] flex items-center justify-center hover:bg-[#f2bc57] cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-[13px] font-semibold text-[#f3f2ec] leading-snug line-clamp-1">
                          {scene.title}
                        </h2>
                        <span className="text-[10px] font-mono text-[#7c808d] shrink-0">
                          {startTc}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-[#e5a93c]/90 mt-0.5 truncate">
                        {scene.slugline}
                      </p>
                      <p className="text-xs text-[#9fa3ad] mt-2 line-clamp-2 leading-relaxed">
                        {scene.action}
                      </p>
                    </div>

                    {/* Card Footer Controls */}
                    <div
                      className="pt-2.5 border-t border-white/6 flex items-center justify-between text-[11px] text-[#7c808d]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="truncate max-w-[155px] font-mono text-[10px]">
                        {scene.dialogue ? "Dialogue" : "Visual Beat"}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={realIdx === 0}
                          onClick={() => onMoveScene(scene.id, "left")}
                          title="Move scene earlier"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={realIdx === project.scenes.length - 1}
                          onClick={() => onMoveScene(scene.id, "right")}
                          title="Move scene later"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateScene(scene.id)}
                          title="Duplicate scene"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteScene(scene.id)}
                          title="Delete scene"
                          className="p-1 rounded hover:bg-[#e05a5a]/20 hover:text-[#e05a5a] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Shot List Table View */
          <div className="space-y-2">
            {visibleScenes.map((scene) => {
              const realIdx = project.scenes.findIndex((s) => s.id === scene.id);
              const isSelected = scene.id === selectedSceneId;
              const imgSrc = scene.imageUrl || generateConceptBoardDataUri(scene);

              return (
                <div
                  key={scene.id}
                  onClick={() => onSelectScene(scene.id)}
                  className={`p-3 rounded-xl flex items-center gap-4 cursor-pointer ${
                    isSelected ? "studio-card-active" : "studio-card"
                  }`}
                >
                  <div className="w-28 sm:w-36 aspect-video rounded-md overflow-hidden bg-black border border-white/10 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={scene.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-semibold text-[#e5a93c]">
                        SC.{String(scene.sceneNumber).padStart(2, "0")}
                      </span>
                      <span className="text-xs font-semibold text-[#f3f2ec] truncate">
                        {scene.title}
                      </span>
                      <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[scene.status]}`} />
                    </div>
                    <div className="text-[11px] font-mono text-[#8e929e]">
                      {scene.slugline} · {scene.shotType} · {scene.lens} · {scene.cameraMovement}
                    </div>
                    <p className="text-xs text-[#a5a9b5] line-clamp-1">{scene.action}</p>
                  </div>
                  <div className="text-right font-mono text-xs text-[#9fa3ad] shrink-0">
                    <div>{scene.durationSec}s</div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayFromScene(realIdx);
                      }}
                      className="mt-1.5 text-[10px] text-[#e5a93c] hover:underline cursor-pointer"
                    >
                      Preview
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Proportional Sequence Timeline Ribbon */}
      {project.scenes.length > 0 && (
        <div className="border-t border-white/8 bg-[#0c0e12] px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#8e929e]">
              <span>Sequence Timeline</span>
              <span className="text-[#5c606d]">·</span>
              <span className="text-[#e5a93c]">{formatDurationShort(totalSec)}</span>
            </div>
            <span className="text-[10px] font-mono text-[#6c707d]">
              {project.scenes.length} shots · {project.fps}fps
            </span>
          </div>

          <div className="flex gap-1 h-7">
            {project.scenes.map((scene: Scene, idx: number) => {
              const widthPct = (scene.durationSec / Math.max(1, totalSec)) * 100;
              const isSelected = scene.id === selectedSceneId;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSelectScene(scene.id)}
                  onDoubleClick={() => onPlayFromScene(idx)}
                  style={{ width: `${Math.max(8, widthPct)}%` }}
                  title={`SC.${String(scene.sceneNumber).padStart(2, "0")} ${scene.title} (${scene.durationSec}s) — Double-click to play`}
                  className={`rounded px-2 flex items-center justify-between text-[10px] font-mono transition-colors truncate cursor-pointer border ${
                    isSelected
                      ? "bg-[#e5a93c]/20 border-[#e5a93c]/70 text-[#f3f2ec]"
                      : "bg-[#15181f] border-white/8 text-[#9fa3ad] hover:bg-[#1d212b]"
                  }`}
                >
                  <span className="truncate">
                    {String(scene.sceneNumber).padStart(2, "0")}
                  </span>
                  <span className="text-[#6c707d] ml-1 hidden sm:inline">
                    {scene.durationSec}s
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
