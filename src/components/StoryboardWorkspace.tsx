"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Film,
  LayoutGrid,
  Loader2,
  Play,
  Plus,
  Rows3,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { Project, Scene, SceneStatus } from "@/lib/types";
import {
  formatDurationShort,
  generateConceptBoardDataUri,
  getSceneCharacters,
  getTotalDuration,
} from "@/lib/cinemaUtils";
import {
  CAMERA_MOVE_SHORT,
  SCENE_STATUS_LABELS,
  SHOT_TYPE_SHORT,
} from "@/lib/thaiLabels";

interface StoryboardWorkspaceProps {
  project: Project;
  selectedSceneId: string | null;
  generatingImageSceneIds: string[];
  isBatchGeneratingImages: boolean;
  onSelectScene: (id: string, openMobileInspector?: boolean) => void;
  onGenerateSceneImage: (sceneId: string) => void;
  onGenerateAllMissingImages: () => void;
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
  generatingImageSceneIds,
  isBatchGeneratingImages,
  onSelectScene,
  onGenerateSceneImage,
  onGenerateAllMissingImages,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onPlayFromScene,
  onUpdateProjectLogline,
}: StoryboardWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | SceneStatus>("all");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");

  const totalSec = getTotalDuration(project.scenes);
  const missingImagesCount = project.scenes.filter((s) => !s.imageUrl).length;

  const visibleScenes = project.scenes.filter((scene) =>
    statusFilter === "all" ? true : scene.status === statusFilter
  );

  return (
    <div className="flex-1 min-w-0 flex flex-col lg:overflow-hidden">
      {/* Top Storyboard Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-white/8 bg-[#0e1014] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <input
              aria-label="เรื่องย่อโปรเจกต์"
              type="text"
              value={project.logline}
              onChange={(e) => onUpdateProjectLogline(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-[13px] text-[#c5c8d1] hover:text-[#f3f2ec] focus:text-[#f3f2ec] focus:outline-none truncate"
              placeholder="พิมพ์เรื่องย่อหรือแนวคิดของวิดีโอนี้..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Batch AI Image Generation Button */}
            <button
              id="btn-generate-all-images"
              type="button"
              onClick={onGenerateAllMissingImages}
              disabled={isBatchGeneratingImages || project.scenes.length === 0}
              className="h-8 px-3 rounded-lg bg-[#e5a93c]/16 hover:bg-[#e5a93c]/25 disabled:opacity-45 border border-[#e5a93c]/45 text-xs font-medium text-[#f2bc57] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isBatchGeneratingImages ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {isBatchGeneratingImages
                  ? "กำลังสร้างภาพทุกฉาก..."
                  : missingImagesCount > 0
                    ? `สร้างภาพ AI (${missingImagesCount} ฉากที่ยังไม่มีภาพ)`
                    : "สร้างภาพ AI ใหม่ทั้งหมด"}
              </span>
            </button>

            {/* Status Filter */}
            <div className="hidden md:flex items-center p-0.5 rounded-lg bg-[#161920] border border-white/8 text-[11px]">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  statusFilter === "all"
                    ? "bg-[#252a34] text-[#f3f2ec]"
                    : "text-[#8e929e] hover:text-[#d5d7de]"
                }`}
              >
                ทั้งหมด
              </button>
              {(["locked", "approved", "draft"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    statusFilter === status
                      ? "bg-[#252a34] text-[#f3f2ec]"
                      : "text-[#8e929e] hover:text-[#d5d7de]"
                  }`}
                >
                  {SCENE_STATUS_LABELS[status]}
                </button>
              ))}
            </div>

            {/* Layout Toggle */}
            <div className="hidden sm:flex items-center p-0.5 rounded-lg bg-[#161920] border border-white/8">
              <button
                type="button"
                onClick={() => setViewLayout("grid")}
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewLayout === "grid"
                    ? "bg-[#252a34] text-[#f3f2ec]"
                    : "text-[#8e929e] hover:text-white"
                }`}
                aria-label="มุมมองการ์ด"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewLayout("list")}
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewLayout === "list"
                    ? "bg-[#252a34] text-[#f3f2ec]"
                    : "text-[#8e929e] hover:text-white"
                }`}
                aria-label="มุมมองรายการ"
              >
                <Rows3 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              id="btn-add-scene"
              type="button"
              onClick={onAddScene}
              className="h-8 px-3 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-medium text-[#f3f2ec] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#e5a93c]" />
              <span>เพิ่มฉาก</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Storyboard Grid / Shot List */}
      <div className="flex-1 lg:overflow-y-auto p-4 sm:p-6">
        {visibleScenes.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3">
            <Film className="w-8 h-8 text-[#5c606d]" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#cfd2da]">ยังไม่มีฉากในรายการนี้</p>
              <p className="text-xs text-[#7c808d]">
                กดปุ่มเพิ่มฉากใหม่ หรือไปที่แท็บ &ldquo;1. เขียนบท AI&rdquo; เพื่อสร้างฉากอัตโนมัติ
              </p>
            </div>
            <button
              type="button"
              onClick={onAddScene}
              className="h-9 px-4 rounded-lg bg-[#e5a93c] text-[#0b0c0e] text-xs font-semibold cursor-pointer"
            >
              + เพิ่มฉากแรก
            </button>
          </div>
        ) : viewLayout === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
            {visibleScenes.map((scene) => {
              const realIdx = project.scenes.findIndex((s) => s.id === scene.id);
              const isSelected = scene.id === selectedSceneId;
              const isGenerating = generatingImageSceneIds.includes(scene.id);
              const imgSrc = scene.imageUrl || generateConceptBoardDataUri(scene);

              return (
                <article
                  key={scene.id}
                  onClick={() => onSelectScene(scene.id, false)}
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

                    {getSceneCharacters(scene).map((ch) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={ch.id}
                        src={ch.imageUrl}
                        alt={ch.name}
                        className="absolute w-auto object-contain pointer-events-none"
                        style={{
                          height: `${ch.scalePercent}%`,
                          left: `${ch.xPercent}%`,
                          bottom: `${ch.yPercent}%`,
                          transform: `translateX(-50%)${ch.flipX ? " scaleX(-1)" : ""}`,
                          filter: "brightness(0.90)",
                        }}
                      />
                    ))}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35 pointer-events-none" />

                    {/* Friendly empty-image cue so users know to tap Generate AI Image */}
                    {!scene.imageUrl && !isGenerating && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
                        <span className="px-3 py-1 rounded-full bg-black/65 border border-[#e5a93c]/35 text-[11px] text-[#f2bc57] backdrop-blur-xs">
                          ยังไม่ได้สร้างภาพ AI · กดปุ่มด้านล่าง
                        </span>
                      </div>
                    )}

                    {/* Generating Loader Overlay */}
                    {isGenerating && (
                      <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-2 z-10">
                        <Loader2 className="w-6 h-6 animate-spin text-[#e5a93c]" />
                        <span className="text-xs font-medium text-[#f3f2ec]">
                          กำลังสร้างภาพ AI...
                        </span>
                      </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs border border-white/12 text-[11px] font-semibold text-[#f3f2ec]">
                        ฉากที่ {scene.sceneNumber}
                      </span>
                      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs border border-white/12 text-[10px] text-[#d5d7de]">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[scene.status]}`} />
                        <span>{scene.durationSec} วิ</span>
                      </div>
                    </div>

                    {/* Bottom frame shot tags & play button */}
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#e5e6eb]/95 bg-black/70 px-2 py-0.5 rounded border border-white/10 truncate">
                        {SHOT_TYPE_SHORT[scene.shotType]} · {CAMERA_MOVE_SHORT[scene.cameraMovement]}
                      </span>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title="พรีวิวจากฉากนี้"
                          onClick={() => onPlayFromScene(realIdx)}
                          className="w-7 h-7 rounded-md bg-[#e5a93c] text-[#0b0c0e] flex items-center justify-center hover:bg-[#f2bc57] cursor-pointer shadow"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h2 className="text-[13px] font-semibold text-[#f3f2ec] leading-snug line-clamp-1">
                        {scene.title}
                      </h2>
                      <p className="text-xs text-[#9fa3ad] mt-1.5 line-clamp-2 leading-relaxed">
                        {scene.action}
                      </p>
                    </div>

                    {/* Direct 1-Click Action Buttons (Super Easy for Beginners & Mobile!) */}
                    <div
                      className="grid grid-cols-2 gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() => onGenerateSceneImage(scene.id)}
                        className="h-8 px-2.5 rounded-lg bg-[#e5a93c]/16 hover:bg-[#e5a93c]/28 disabled:opacity-50 border border-[#e5a93c]/40 text-[11px] font-medium text-[#f2bc57] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isGenerating ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Wand2 className="w-3 h-3" />
                        )}
                        <span>{scene.imageUrl ? "สร้างภาพใหม่" : "สร้างภาพ AI"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectScene(scene.id, true)}
                        className="h-8 px-2.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-[11px] font-medium text-[#e5e6eb] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3 text-[#9fa3ad]" />
                        <span>แก้ไขฉาก</span>
                      </button>
                    </div>

                    {/* Card Footer Controls */}
                    <div
                      className="pt-2 border-t border-white/6 flex items-center justify-between text-[11px] text-[#7c808d]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="truncate max-w-[140px]">
                        {scene.dialogue ? "มีบทพูด / ซับไตเติล" : "ฉากภาพบรรยากาศ"}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={realIdx === 0}
                          onClick={() => onMoveScene(scene.id, "left")}
                          title="ย้ายไปก่อนหน้า"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={realIdx === project.scenes.length - 1}
                          onClick={() => onMoveScene(scene.id, "right")}
                          title="ย้ายไปถัดไป"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateScene(scene.id)}
                          title="ทำสำเนาฉาก"
                          className="p-1 rounded hover:bg-white/8 hover:text-[#f3f2ec] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteScene(scene.id)}
                          title="ลบฉาก"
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
              const isGenerating = generatingImageSceneIds.includes(scene.id);
              const imgSrc = scene.imageUrl || generateConceptBoardDataUri(scene);

              return (
                <div
                  key={scene.id}
                  onClick={() => onSelectScene(scene.id, true)}
                  className={`p-3 rounded-xl flex items-center gap-3 sm:gap-4 cursor-pointer ${
                    isSelected ? "studio-card-active" : "studio-card"
                  }`}
                >
                  <div className="w-24 sm:w-36 aspect-video rounded-md overflow-hidden bg-black border border-white/10 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={scene.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#e5a93c]">
                        ฉาก {scene.sceneNumber}
                      </span>
                      <span className="text-xs font-semibold text-[#f3f2ec] truncate">
                        {scene.title}
                      </span>
                      <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[scene.status]}`} />
                    </div>
                    <div className="text-[11px] text-[#8e929e]">
                      {SHOT_TYPE_SHORT[scene.shotType]} · {CAMERA_MOVE_SHORT[scene.cameraMovement]} ·{" "}
                      {scene.durationSec} วินาที
                    </div>
                    <p className="text-xs text-[#a5a9b5] line-clamp-1">{scene.action}</p>
                  </div>
                  <div
                    className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => onGenerateSceneImage(scene.id)}
                      className="h-7 px-2.5 rounded-md bg-[#e5a93c]/16 border border-[#e5a93c]/40 text-[11px] text-[#f2bc57] flex items-center gap-1 cursor-pointer"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3" />
                      )}
                      <span>สร้างภาพ AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayFromScene(realIdx)}
                      className="h-7 px-2.5 rounded-md bg-white/6 text-[11px] text-[#cfd2da] cursor-pointer"
                    >
                      พรีวิว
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
        <div className="border-t border-white/8 bg-[#0c0e12] px-4 sm:px-6 pt-3 pb-20 lg:py-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2 text-[11px] text-[#9fa3ad]">
              <span className="font-medium">ไทม์ไลน์ลำดับฉาก</span>
              <span className="text-[#5c606d]">·</span>
              <span className="text-[#e5a93c] font-mono">
                รวม {formatDurationShort(totalSec)}
              </span>
            </div>
            <span className="text-[11px] text-[#6c707d]">
              {project.scenes.length} ฉาก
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
                  onClick={() => onSelectScene(scene.id, false)}
                  onDoubleClick={() => onPlayFromScene(idx)}
                  style={{ width: `${Math.max(8, widthPct)}%` }}
                  title={`ฉากที่ ${scene.sceneNumber}: ${scene.title} (${scene.durationSec} วินาที)`}
                  className={`rounded-md px-2 flex items-center justify-between text-[10px] font-mono transition-colors truncate cursor-pointer border ${
                    isSelected
                      ? "bg-[#e5a93c]/20 border-[#e5a93c]/70 text-[#f3f2ec]"
                      : "bg-[#15181f] border-white/8 text-[#9fa3ad] hover:bg-[#1d212b]"
                  }`}
                >
                  <span className="truncate">ฉาก {scene.sceneNumber}</span>
                  <span className="text-[#6c707d] ml-1 hidden sm:inline">
                    {scene.durationSec}วิ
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
