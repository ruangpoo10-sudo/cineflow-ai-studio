"use client";

import React, { useEffect, useState } from "react";
import { Project, Scene, WorkspaceTab } from "@/lib/types";
import { INITIAL_PROJECTS } from "@/lib/seedData";
import { downloadTextFile, loadProjects, saveProjects } from "@/lib/storage";
import { reindexScenes, scenesToScreenplay } from "@/lib/cinemaUtils";
import { StudioHeader } from "@/components/StudioHeader";
import { ProjectSidebar } from "@/components/ProjectSidebar";
import { StoryboardWorkspace } from "@/components/StoryboardWorkspace";
import { SceneInspector } from "@/components/SceneInspector";
import { ScriptWorkspace } from "@/components/ScriptWorkspace";
import { AnimaticPlayer } from "@/components/AnimaticPlayer";
import { NewProjectModal } from "@/components/NewProjectModal";

export default function CineFlowStudioPage() {
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [hydrated, setHydrated] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(
    INITIAL_PROJECTS[0].scenes[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("storyboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [animaticState, setAnimaticState] = useState<{ open: boolean; startIdx: number }>({
    open: false,
    startIdx: 0,
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const loaded = loadProjects();
      setProjects(loaded);
      setActiveProjectId(loaded[0]?.id ?? INITIAL_PROJECTS[0].id);
      setSelectedSceneId(loaded[0]?.scenes[0]?.id ?? null);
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
    }, 3200);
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
    notify(`สร้างโปรเจกต์ "${project.title}" เรียบร้อย`);
  };

  const handleDuplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: Project = {
      ...source,
      id: `proj-copy-${Date.now()}`,
      title: `${source.title} (Copy)`,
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
    notify("ลบโปรเจกต์แล้ว");
  };

  const handleAddScene = () => {
    const palettes: Scene["paletteSeed"][] = ["amber", "slate", "crimson", "emerald", "monochrome"];
    const nextNum = activeProject.scenes.length + 1;
    const newScene: Scene = {
      id: `sc-${Date.now()}`,
      sceneNumber: nextNum,
      slugline: `INT. NEW LOCATION - NIGHT`,
      title: `ฉากที่ ${nextNum}`,
      action: "อธิบายเหตุการณ์และการเคลื่อนไหวในเฟรมนี้...",
      dialogue: "",
      soundCue: "Ambient room tone",
      visualPrompt: `Medium shot, ${activeProject.visualStyle}, atmospheric cinema lighting, 35mm lens`,
      shotType: "Medium",
      cameraMovement: "Slow Dolly In",
      lens: "35mm",
      lighting: "Motivated tungsten rim light",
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
    notify(`เพิ่มฉาก SC.${String(nextNum).padStart(2, "0")} แล้ว`);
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

  const handleDuplicateScene = (sceneId: string) => {
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    if (idx === -1) return;
    const original = activeProject.scenes[idx];
    const cloned: Scene = {
      ...original,
      id: `sc-dup-${Date.now()}`,
      title: `${original.title} (B)`,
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
    notify("ลบฉากออกจากสตอรี่บอร์ดแล้ว");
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
    downloadTextFile(`${slug || "cineflow"}-screenplay.md`, content, "text/markdown;charset=utf-8");
    notify("ดาวน์โหลดไฟล์ Screenplay (.md) แล้ว");
  };

  const handleExportJson = () => {
    const slug = activeProject.title.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-");
    downloadTextFile(
      `${slug || "cineflow"}-project.json`,
      JSON.stringify(activeProject, null, 2),
      "application/json;charset=utf-8"
    );
    notify("ดาวน์โหลดไฟล์ Project (.json) แล้ว");
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#0b0c0e] text-[#f3f2ec] overflow-hidden">
      <StudioHeader
        project={activeProject}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onPlayAnimatic={() => setAnimaticState({ open: true, startIdx: 0 })}
        onExportScreenplay={handleExportScreenplay}
        onExportJson={handleExportJson}
        onToggleSidebar={() => setIsSidebarOpen((o) => !o)}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden">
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
          <div className="flex-1 min-w-0 flex flex-col xl:flex-row overflow-hidden">
            <StoryboardWorkspace
              project={activeProject}
              selectedSceneId={selectedScene?.id ?? null}
              onSelectScene={setSelectedSceneId}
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
              onUpdateScene={handleUpdateScene}
              onNotify={notify}
            />
          </div>
        ) : (
          <ScriptWorkspace
            project={activeProject}
            onUpdateScript={(scriptContent) =>
              updateActiveProject((proj) => ({ ...proj, scriptContent }))
            }
            onSyncScenesFromScript={(parsedScenes) => {
              const next = reindexScenes(parsedScenes);
              updateActiveProject((proj) => ({ ...proj, scenes: next }));
              setSelectedSceneId(next[0]?.id ?? null);
              setActiveTab("storyboard");
              notify(`อัปเดต ${next.length} ฉากไปยัง Storyboard เรียบร้อย`);
            }}
            onApplyGeneratedScript={({ title, logline, scriptContent, scenes, mode }) => {
              const next = reindexScenes(scenes);
              updateActiveProject((proj) => ({
                ...proj,
                title,
                logline,
                scriptContent,
                scenes: next,
              }));
              setSelectedSceneId(next[0]?.id ?? null);
              notify(
                `สร้างสคริปต์และ ${next.length} ฉากสำเร็จ (${
                  mode === "gemini" ? "Gemini AI" : "Studio Engine"
                })`
              );
            }}
          />
        )}
      </main>

      <NewProjectModal
        isOpen={isNewProjectOpen}
        onClose={() => setIsNewProjectOpen(false)}
        onCreateProject={handleCreateProject}
      />

      {animaticState.open && (
        <AnimaticPlayer
          project={activeProject}
          isOpen={animaticState.open}
          initialSceneIndex={animaticState.startIdx}
          onClose={() => setAnimaticState((s) => ({ ...s, open: false }))}
        />
      )}

      {/* Non-intrusive Studio Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-lg bg-[#1c2028] border border-[#e5a93c]/45 text-xs text-[#f3f2ec] shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
