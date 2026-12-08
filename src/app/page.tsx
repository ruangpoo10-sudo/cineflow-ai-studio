"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Project, Scene, VoicePresetId, WorkspaceTab } from "@/lib/types";
import { INITIAL_PROJECTS } from "@/lib/seedData";
import {
  compressImageDataUri,
  downloadTextFile,
  loadGeminiKey,
  loadHfToken,
  loadProjects,
  saveGeminiKey,
  saveHfToken,
  saveProjects,
} from "@/lib/storage";
import { reindexScenes, scenesToScreenplay } from "@/lib/cinemaUtils";
import { StudioHeader } from "@/components/StudioHeader";
import { ProjectSidebar } from "@/components/ProjectSidebar";
import { StoryboardWorkspace } from "@/components/StoryboardWorkspace";
import { SceneInspector } from "@/components/SceneInspector";
import { ScriptWorkspace } from "@/components/ScriptWorkspace";
import { AnimaticPlayer } from "@/components/AnimaticPlayer";
import { VideoStudioModal } from "@/components/VideoStudioModal";
import { NewProjectModal } from "@/components/NewProjectModal";
import { ApiKeyModal } from "@/components/ApiKeyModal";

export default function CineFlowStudioPage() {
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [hydrated, setHydrated] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(
    INITIAL_PROJECTS[0].scenes[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("storyboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isInspectorMobileOpen, setIsInspectorMobileOpen] = useState(false);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isVideoStudioOpen, setIsVideoStudioOpen] = useState(false);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [hfToken, setHfToken] = useState("");
  const [voicePreset, setVoicePreset] = useState<VoicePresetId>("horror-deep");
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [animaticState, setAnimaticState] = useState<{ open: boolean; startIdx: number }>({
    open: false,
    startIdx: 0,
  });
  const [generatingImageSceneIds, setGeneratingImageSceneIds] = useState<string[]>([]);
  const [isBatchGeneratingImages, setIsBatchGeneratingImages] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const loaded = loadProjects();
      setProjects(loaded);
      setActiveProjectId(loaded[0]?.id ?? INITIAL_PROJECTS[0].id);
      setSelectedSceneId(loaded[0]?.scenes[0]?.id ?? null);
      setGeminiKey(loadGeminiKey());
      setHfToken(loadHfToken());
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hydrated) {
      saveProjects(projects);
    }
  }, [projects, hydrated]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 4200);
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? INITIAL_PROJECTS[0];

  const selectedScene =
    activeProject.scenes.find((s) => s.id === selectedSceneId) ??
    activeProject.scenes[0] ??
    null;

  const updateActiveProject = (updater: (project: Project) => Project) => {
    setProjects((prev) =>
      prev.map((proj) =>
        proj.id === activeProject.id
          ? { ...updater(proj), updatedAt: new Date().toISOString() }
          : proj
      )
    );
  };

  const handleSelectProject = (id: string) => {
    setActiveProjectId(id);
    const target = projects.find((p) => p.id === id);
    setSelectedSceneId(target?.scenes[0]?.id ?? null);
  };

  const handleCreateProject = (project: Project) => {
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(project.id);
    setSelectedSceneId(project.scenes[0]?.id ?? null);
    setActiveTab("storyboard");
    notify(`สร้างโปรเจกต์ "${project.title}" เรียบร้อยแล้ว`);
  };

  const handleDuplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: Project = {
      ...source,
      id: `proj-copy-${Date.now()}`,
      title: `${source.title} (สำเนา)`,
      scenes: source.scenes.map((s, idx) => ({
        ...s,
        id: `sc-copy-${Date.now()}-${idx}`,
      })),
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
    setSelectedSceneId(copy.scenes[0]?.id ?? null);
    notify(`ทำสำเนาโปรเจกต์ "${source.title}" แล้ว`);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProjectId === id) {
      setActiveProjectId(remaining[0].id);
      setSelectedSceneId(remaining[0].scenes[0]?.id ?? null);
    }
    notify("ลบโปรเจกต์เรียบร้อยแล้ว");
  };

  const handleAddScene = () => {
    const palettes: Scene["paletteSeed"][] = ["amber", "slate", "crimson", "emerald", "monochrome"];
    const nextNum = activeProject.scenes.length + 1;
    const newScene: Scene = {
      id: `sc-${Date.now()}`,
      sceneNumber: nextNum,
      slugline: `INT. LOCATION - NIGHT`,
      title: `ฉากที่ ${nextNum}`,
      action: "อธิบายเหตุการณ์และการเคลื่อนไหวในฉากนี้...",
      dialogue: "",
      soundCue: "เสียงบรรยากาศเบาๆ",
      visualPrompt: `Medium cinematic shot, ${activeProject.visualStyle}, atmospheric lighting, 35mm film grain`,
      shotType: "Medium",
      cameraMovement: "Slow Dolly In",
      lens: "35mm",
      lighting: "แสงสีอบอุ่นนุ่มนวล",
      durationSec: 6,
      paletteSeed: palettes[(nextNum - 1) % palettes.length],
      status: "draft",
    };

    updateActiveProject((proj) => {
      const nextScenes = reindexScenes([...proj.scenes, newScene]);
      return {
        ...proj,
        scenes: nextScenes,
        scriptContent: scenesToScreenplay({ ...proj, scenes: nextScenes }),
      };
    });
    setSelectedSceneId(newScene.id);
    notify(`เพิ่มฉากที่ ${nextNum} แล้ว`);
  };

  const handleUpdateScene = (sceneId: string, patch: Partial<Scene>) => {
    updateActiveProject((proj) => {
      const nextScenes = proj.scenes.map((s) =>
        s.id === sceneId ? { ...s, ...patch } : s
      );
      return {
        ...proj,
        scenes: nextScenes,
      };
    });
  };

  const generateImageForSceneObj = async (
    targetScene: Scene,
    visualStyle = activeProject.visualStyle,
    aspectRatio = activeProject.aspectRatio
  ): Promise<boolean> => {
    const sceneId = targetScene.id;
    setGeneratingImageSceneIds((prev) =>
      prev.includes(sceneId) ? prev : [...prev, sceneId]
    );

    try {
      const prompt =
        targetScene.visualPrompt.trim() ||
        `${targetScene.shotType} shot, ${targetScene.title}, ${targetScene.action}`;

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (hfToken.trim()) headers["x-hf-token"] = hfToken.trim();
      if (geminiKey.trim()) headers["x-gemini-key"] = geminiKey.trim();

      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt,
          sceneTitle: targetScene.title,
          slugline: targetScene.slugline,
          visualStyle,
          aspectRatio,
        }),
      });

      const data = await res.json();
      if (res.ok && data.imageUrl) {
        const optimizedUrl = await compressImageDataUri(data.imageUrl);
        handleUpdateScene(sceneId, { imageUrl: optimizedUrl });
        const engineTag =
          data.mode === "huggingface"
            ? "FLUX AI"
            : data.mode === "gemini"
              ? "Gemini AI"
              : "AI";
        notify(`สร้างภาพ ฉากที่ ${targetScene.sceneNumber} สำเร็จ (${engineTag})`);
        return true;
      }

      notify(data.error || "ไม่สามารถสร้างภาพ AI ได้ กรุณาลองใหม่อีกครั้ง");
      return false;
    } catch {
      notify("เกิดข้อผิดพลาดระหว่างเชื่อมต่อระบบสร้างภาพ AI");
      return false;
    } finally {
      setGeneratingImageSceneIds((prev) => prev.filter((id) => id !== sceneId));
    }
  };

  const handleGenerateSceneImage = async (sceneId: string): Promise<boolean> => {
    const targetScene = activeProject.scenes.find((s) => s.id === sceneId);
    if (!targetScene) return false;
    return generateImageForSceneObj(targetScene);
  };

  const generateImagesBatch = async (targets: Scene[]) => {
    if (targets.length === 0) return;
    setIsBatchGeneratingImages(true);
    let successCount = 0;

    try {
      for (const sc of targets) {
        const ok = await generateImageForSceneObj(sc);
        if (ok) successCount++;
      }
      if (successCount > 0) {
        notify(`สร้างภาพ AI เสร็จแล้ว ${successCount}/${targets.length} ฉาก`);
      }
    } finally {
      setIsBatchGeneratingImages(false);
    }
  };

  const handleGenerateAllMissingImages = async () => {
    const missing = activeProject.scenes.filter((s) => !s.imageUrl);
    const targets = missing.length > 0 ? missing : activeProject.scenes;
    await generateImagesBatch(targets);
  };

  const handleDuplicateScene = (sceneId: string) => {
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    if (idx === -1) return;
    const original = activeProject.scenes[idx];
    const cloned: Scene = {
      ...original,
      id: `sc-dup-${Date.now()}`,
      title: `${original.title} (สำเนา)`,
      status: "draft",
    };
    updateActiveProject((proj) => {
      const next = [...proj.scenes];
      next.splice(idx + 1, 0, cloned);
      return { ...proj, scenes: reindexScenes(next) };
    });
    setSelectedSceneId(cloned.id);
    notify("ทำสำเนาฉากแล้ว");
  };

  const handleDeleteScene = (sceneId: string) => {
    updateActiveProject((proj) => {
      const next = reindexScenes(proj.scenes.filter((s) => s.id !== sceneId));
      return { ...proj, scenes: next };
    });
    if (selectedSceneId === sceneId) {
      const nextFallback = activeProject.scenes.find((s) => s.id !== sceneId);
      setSelectedSceneId(nextFallback?.id ?? null);
    }
    notify("ลบฉากออกแล้ว");
  };

  const handleMoveScene = (sceneId: string, direction: "left" | "right") => {
    updateActiveProject((proj) => {
      const idx = proj.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return proj;
      const targetIdx = direction === "left" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= proj.scenes.length) return proj;
      const next = [...proj.scenes];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { ...proj, scenes: reindexScenes(next) };
    });
  };

  const handleExportScreenplay = () => {
    const content = activeProject.scriptContent || scenesToScreenplay(activeProject);
    const slug = activeProject.title.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-");
    downloadTextFile(`${slug || "cineflow"}-script.md`, content, "text/markdown;charset=utf-8");
    notify("ดาวน์โหลดไฟล์บท (.md) เรียบร้อยแล้ว");
  };

  const handleExportJson = () => {
    const slug = activeProject.title.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-");
    downloadTextFile(
      `${slug || "cineflow"}-project.json`,
      JSON.stringify(activeProject, null, 2),
      "application/json;charset=utf-8"
    );
    notify("ดาวน์โหลดไฟล์สำรองโปรเจกต์ (.json) แล้ว");
  };

  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col bg-[#0b0c0e] text-[#f3f2ec] lg:overflow-hidden">
      <StudioHeader
        project={activeProject}
        activeTab={activeTab}
        hasHfToken={Boolean(hfToken.trim() || geminiKey.trim())}
        onTabChange={setActiveTab}
        onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
        onOpenVideoStudio={() => setIsVideoStudioOpen(true)}
        onPlayAnimatic={() => setAnimaticState({ open: true, startIdx: 0 })}
        onExportScreenplay={handleExportScreenplay}
        onExportJson={handleExportJson}
        onToggleSidebar={() => setIsSidebarOpen((o) => !o)}
      />

      {/* Transparent AI Diagnostic Warning Banner (shown only if Gemini fell back to template) */}
      {aiWarning && (
        <div className="px-4 py-2.5 bg-[#e5a93c]/14 border-b border-[#e5a93c]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-[#f6dfb0]">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-[#e5a93c] shrink-0 mt-0.5" />
            <span className="break-words">
              <strong>ใช้บทตัวอย่างสำรองชั่วคราว:</strong> {aiWarning}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsApiKeyModalOpen(true)}
              className="h-7 px-2.5 rounded-md bg-[#e5a93c] text-[#0b0c0e] text-[11px] font-semibold cursor-pointer"
            >
              ทดสอบ / แก้คีย์ AI
            </button>
            <button
              type="button"
              onClick={() => setAiWarning(null)}
              className="p-1 rounded hover:bg-white/10 text-[#f6dfb0] cursor-pointer"
              aria-label="ปิดข้อความแจ้งเตือน"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        <ProjectSidebar
          projects={projects}
          activeProjectId={activeProject.id}
          isOpenMobile={isSidebarOpen}
          onCloseMobile={() => setIsSidebarOpen(false)}
          onSelectProject={handleSelectProject}
          onOpenNewProject={() => setIsNewProjectOpen(true)}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onUpdateProjectMeta={(patch) =>
            updateActiveProject((proj) => ({ ...proj, ...patch }))
          }
          onImportProject={(imported) => {
            setProjects((prev) => [imported, ...prev]);
            setActiveProjectId(imported.id);
            setSelectedSceneId(imported.scenes[0]?.id ?? null);
            notify(`นำเข้าโปรเจกต์ "${imported.title}" แล้ว`);
          }}
        />

        {activeTab === "storyboard" ? (
          <div className="flex-1 min-w-0 flex flex-col xl:flex-row lg:overflow-hidden">
            <StoryboardWorkspace
              project={activeProject}
              selectedSceneId={selectedScene?.id ?? null}
              generatingImageSceneIds={generatingImageSceneIds}
              isBatchGeneratingImages={isBatchGeneratingImages}
              onSelectScene={(id, openMobile) => {
                setSelectedSceneId(id);
                if (openMobile) setIsInspectorMobileOpen(true);
              }}
              onGenerateSceneImage={handleGenerateSceneImage}
              onGenerateAllMissingImages={handleGenerateAllMissingImages}
              onAddScene={handleAddScene}
              onDuplicateScene={handleDuplicateScene}
              onDeleteScene={handleDeleteScene}
              onMoveScene={handleMoveScene}
              onPlayFromScene={(idx) => setAnimaticState({ open: true, startIdx: idx })}
              onUpdateProjectLogline={(logline) =>
                updateActiveProject((proj) => ({ ...proj, logline }))
              }
            />

            <SceneInspector
              scene={selectedScene}
              visualStyle={activeProject.visualStyle}
              voicePreset={voicePreset}
              projectVoiceStylePrompt={activeProject.voiceStylePrompt}
              geminiKey={geminiKey}
              isGeneratingImage={
                selectedScene ? generatingImageSceneIds.includes(selectedScene.id) : false
              }
              isOpenMobile={isInspectorMobileOpen}
              onCloseMobile={() => setIsInspectorMobileOpen(false)}
              onGenerateImage={handleGenerateSceneImage}
              onUpdateScene={handleUpdateScene}
              onNotify={notify}
            />
          </div>
        ) : (
          <ScriptWorkspace
            project={activeProject}
            geminiKey={geminiKey}
            onUpdateScript={(scriptContent) =>
              updateActiveProject((proj) => ({ ...proj, scriptContent }))
            }
            onSyncScenesFromScript={(parsedScenes) => {
              const next = reindexScenes(parsedScenes);
              updateActiveProject((proj) => ({ ...proj, scenes: next }));
              setSelectedSceneId(next[0]?.id ?? null);
              setActiveTab("storyboard");
              notify(`อัปเดต ${next.length} ฉากไปยังหน้าสตอรี่บอร์ดแล้ว`);
            }}
            onApplyGeneratedScript={({
              title,
              logline,
              scriptContent,
              scenes,
              mode,
              model,
              aiError,
              autoGenerateImages,
            }) => {
              const next = reindexScenes(scenes);
              updateActiveProject((proj) => ({
                ...proj,
                title,
                logline,
                scriptContent,
                scenes: next,
              }));
              setSelectedSceneId(next[0]?.id ?? null);
              setActiveTab("storyboard");

              if (mode === "gemini") {
                setAiWarning(null);
                notify(
                  `สร้างบทจริงด้วย Gemini (${model || "AI"}) เสร็จแล้ว ${next.length} ฉาก${
                    autoGenerateImages ? " — กำลังสร้างภาพ..." : ""
                  }`
                );
              } else {
                setAiWarning(
                  aiError ||
                    "เชื่อมต่อ Gemini API ไม่สำเร็จ จึงใช้โครงบทสำรองชั่วคราว (กดทดสอบคีย์เพื่อดูสาเหตุ)"
                );
                notify("เชื่อมต่อ Gemini ไม่สำเร็จ — ดูสาเหตุด้านบนหน้าจอ");
              }

              if (autoGenerateImages) {
                void generateImagesBatch(next);
              }
            }}
          />
        )}
      </main>

      <NewProjectModal
        isOpen={isNewProjectOpen}
        onClose={() => setIsNewProjectOpen(false)}
        onCreateProject={handleCreateProject}
      />

      {isApiKeyModalOpen && (
        <ApiKeyModal
          isOpen={isApiKeyModalOpen}
          currentGeminiKey={geminiKey}
          currentHfToken={hfToken}
          onClose={() => setIsApiKeyModalOpen(false)}
          onSaveKeys={({ geminiKey: nextGemini, hfToken: nextHf }) => {
            setGeminiKey(nextGemini);
            setHfToken(nextHf);
            saveGeminiKey(nextGemini);
            saveHfToken(nextHf);
            setAiWarning(null);
            notify("บันทึกการตั้งค่าคีย์ AI เรียบร้อยแล้ว!");
          }}
        />
      )}

      {isVideoStudioOpen && (
        <VideoStudioModal
          project={activeProject}
          isOpen={isVideoStudioOpen}
          initialSceneIndex={Math.max(
            0,
            activeProject.scenes.findIndex((s) => s.id === selectedScene?.id)
          )}
          voicePreset={voicePreset}
          geminiKey={geminiKey}
          onVoicePresetChange={setVoicePreset}
          onUpdateVoiceStylePrompt={(prompt) =>
            updateActiveProject((proj) => ({ ...proj, voiceStylePrompt: prompt }))
          }
          onClose={() => setIsVideoStudioOpen(false)}
          onOpenQuickPreview={() => setAnimaticState({ open: true, startIdx: 0 })}
        />
      )}

      {animaticState.open && (
        <AnimaticPlayer
          project={activeProject}
          isOpen={animaticState.open}
          initialSceneIndex={animaticState.startIdx}
          voicePreset={voicePreset}
          geminiKey={geminiKey}
          onVoicePresetChange={setVoicePreset}
          onClose={() => setAnimaticState((s) => ({ ...s, open: false }))}
          onOpenVideoStudio={() => setIsVideoStudioOpen(true)}
        />
      )}

      {/* Non-intrusive Studio Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 left-5 sm:left-auto z-50 px-4 py-2.5 rounded-xl bg-[#1c2028] border border-[#e5a93c]/45 text-xs text-[#f3f2ec] shadow-2xl text-center sm:text-left"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
