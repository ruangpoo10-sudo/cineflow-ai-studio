import { AspectRatio, CameraMovement, FrameRate, Project, Scene, ShotType } from "./types";

/**
 * Formats seconds into SMPTE timecode HH:MM:SS:FF.
 */
export function formatTimecode(totalSeconds: number, fps: FrameRate = 24): string {
  const safeSeconds = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const totalFrames = Math.round(safeSeconds * fps);
  const frames = totalFrames % fps;
  const wholeSeconds = Math.floor(totalFrames / fps);

  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
}

/**
 * Formats seconds as concise duration label e.g. "1m 18s" or "42s".
 */
export function formatDurationShort(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/**
 * Computes total runtime in seconds across all scenes.
 */
export function getTotalDuration(scenes: Scene[]): number {
  return scenes.reduce((acc, s) => acc + Math.max(1, Number(s.durationSec) || 0), 0);
}

/**
 * Computes cumulative start time (seconds) for each scene index.
 */
export function getSceneStartTimes(scenes: Scene[]): number[] {
  let cursor = 0;
  return scenes.map((scene) => {
    const start = cursor;
    cursor += Math.max(1, Number(scene.durationSec) || 0);
    return start;
  });
}

/**
 * Returns CSS aspect-ratio value for a project aspect ratio.
 */
export function getAspectCss(ratio: AspectRatio): string {
  switch (ratio) {
    case "2.39:1":
      return "2.39 / 1";
    case "16:9":
      return "16 / 9";
    case "9:16":
      return "9 / 16";
    case "1:1":
      return "1 / 1";
  }
}

/**
 * Re-indexes sceneNumber sequentially starting at 1.
 */
export function reindexScenes(scenes: Scene[]): Scene[] {
  return scenes.map((scene, index) => ({
    ...scene,
    sceneNumber: index + 1,
  }));
}

/**
 * Converts a project's scenes into a clean Fountain-style screenplay string.
 */
export function scenesToScreenplay(project: Pick<Project, "title" | "logline" | "scenes">): string {
  const header = [
    `TITLE: ${project.title.toUpperCase()}`,
    `LOGLINE: ${project.logline}`,
    `---`,
    "",
  ];

  const body = project.scenes.flatMap((scene) => {
    const lines = [
      `SCENE ${String(scene.sceneNumber).padStart(2, "0")} — ${scene.slugline}`,
      `[${scene.shotType} | ${scene.lens} | ${scene.cameraMovement} | ${scene.durationSec}s]`,
      "",
      scene.action,
    ];
    if (scene.dialogue.trim()) {
      lines.push("", scene.dialogue.trim());
    }
    if (scene.soundCue.trim()) {
      lines.push("", `SFX/AUDIO: ${scene.soundCue.trim()}`);
    }
    lines.push("", "");
    return lines;
  });

  return [...header, ...body].join("\n").trim();
}

/**
 * Parses a Fountain/structured screenplay text into Scene objects so users can
 * write in Script view and break down directly into Storyboard cards.
 */
export function parseScreenplayToScenes(scriptContent: string, existingScenes: Scene[] = []): Scene[] {
  const lines = scriptContent.split(/\r?\n/);
  const headingRegex = /^(?:SCENE\s+\d+\s*[—\-:]\s*)?((?:INT\.|EXT\.|INT\.\/EXT\.|I\/E\.).+)$/i;

  interface RawBlock {
    slugline: string;
    metaLine?: string;
    bodyLines: string[];
  }

  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const match = trimmed.match(headingRegex);
    if (match) {
      if (current) blocks.push(current);
      current = {
        slugline: match[1].trim().toUpperCase(),
        bodyLines: [],
      };
    } else if (current) {
      if (!current.metaLine && /^\[.+\]$/.test(trimmed)) {
        current.metaLine = trimmed.slice(1, -1);
      } else {
        current.bodyLines.push(rawLine);
      }
    }
  }
  if (current) blocks.push(current);

  if (blocks.length === 0) {
    return existingScenes;
  }

  const palettes: Scene["paletteSeed"][] = ["amber", "slate", "crimson", "emerald", "monochrome"];

  return blocks.map((block, index) => {
    const prev = existingScenes[index];
    const cleanLines = block.bodyLines.map((l) => l.trim()).filter(Boolean);

    let soundCue = prev?.soundCue ?? "Ambient room tone & subtle score";
    const actionParts: string[] = [];
    const dialogueParts: string[] = [];

    for (let i = 0; i < cleanLines.length; i++) {
      const line = cleanLines[i];
      if (/^SFX\/AUDIO:/i.test(line)) {
        soundCue = line.replace(/^SFX\/AUDIO:\s*/i, "").trim();
      } else if (/^[A-Zก-๙0-9\s().]{2,28}:$/.test(line) || (/^[A-Z][A-Z0-9\s().]{1,24}$/.test(line) && i + 1 < cleanLines.length)) {
        dialogueParts.push(line);
        if (i + 1 < cleanLines.length && !/^SFX\/AUDIO:/i.test(cleanLines[i + 1])) {
          dialogueParts.push(cleanLines[i + 1]);
          i++;
        }
      } else if (line.startsWith('"') || line.startsWith("“")) {
        dialogueParts.push(line);
      } else {
        actionParts.push(line);
      }
    }

    const action = actionParts.join(" ").trim() || prev?.action || "Visual beat unfolding in frame.";
    const dialogue = dialogueParts.join("\n").trim();

    // Parse optional bracketed camera metadata: [Wide | 35mm | Slow Dolly In | 6s]
    let shotType: ShotType = prev?.shotType ?? (index === 0 ? "Establishing" : "Medium");
    let cameraMovement: CameraMovement = prev?.cameraMovement ?? "Slow Dolly In";
    let lens = prev?.lens ?? "35mm";
    let durationSec = prev?.durationSec ?? Math.max(4, Math.min(14, Math.round(action.length / 22) + 4));

    if (block.metaLine) {
      const parts = block.metaLine.split("|").map((p) => p.trim());
      if (parts[0]) shotType = parts[0] as ShotType;
      if (parts[1] && /^(18|24|35|50|85|135)mm$/.test(parts[1])) lens = parts[1] as Scene["lens"];
      if (parts[2]) cameraMovement = parts[2] as CameraMovement;
      if (parts[3]) {
        const sec = parseInt(parts[3].replace(/[^\d]/g, ""), 10);
        if (Number.isFinite(sec) && sec > 0) durationSec = sec;
      }
    }

    const locationTitle = block.slugline
      .replace(/^(?:INT\.\/EXT\.|INT\.|EXT\.|I\/E\.)\s*/i, "")
      .split(/\s*[-—]\s*/)[0]
      .trim();

    const title = prev?.title && prev.slugline === block.slugline
      ? prev.title
      : locationTitle
        ? locationTitle.charAt(0) + locationTitle.slice(1).toLowerCase()
        : `Scene ${index + 1}`;

    return {
      id: prev?.id ?? `scene-${Date.now()}-${index + 1}`,
      sceneNumber: index + 1,
      slugline: block.slugline,
      title,
      action,
      dialogue,
      soundCue,
      visualPrompt: prev?.visualPrompt ?? `${shotType} shot, ${block.slugline.toLowerCase()}, ${action}`,
      shotType,
      cameraMovement,
      lens,
      lighting: prev?.lighting ?? (block.slugline.includes("NIGHT") ? "Low-key tungsten rim & rain reflections" : "Soft directional natural daylight"),
      durationSec,
      imageUrl: prev?.imageUrl,
      paletteSeed: prev?.paletteSeed ?? palettes[index % palettes.length],
      status: prev?.status ?? "draft",
    };
  });
}

/**
 * Generates an atmospheric, director-grade SVG storyboard board data URI
 * for scenes without a photographic still.
 */
export function generateConceptBoardDataUri(scene: Pick<Scene, "sceneNumber" | "shotType" | "cameraMovement" | "lens" | "paletteSeed" | "slugline">): string {
  const palettes = {
    amber: { bg1: "#1A140D", bg2: "#0B0C0E", glow: "#E5A93C", mid: "#5C3D18", ink: "#F2D59B" },
    slate: { bg1: "#111924", bg2: "#0A0D12", glow: "#6898C8", mid: "#24384E", ink: "#BDD6EE" },
    crimson: { bg1: "#211114", bg2: "#0B0B0D", glow: "#D96658", mid: "#542228", ink: "#F0B6AE" },
    emerald: { bg1: "#0F1D19", bg2: "#0A0D0D", glow: "#4FB389", mid: "#1F4437", ink: "#B2E2CD" },
    monochrome: { bg1: "#1C1D20", bg2: "#0B0C0E", glow: "#C8C6BE", mid: "#3C3E44", ink: "#E6E4DC" },
  };

  const p = palettes[scene.paletteSeed] ?? palettes.amber;
  const isClose = scene.shotType.includes("Close-Up");
  const isWide = scene.shotType === "Wide" || scene.shotType === "Establishing" || scene.shotType === "Aerial";

  // Silhouette staging geometry based on shot size
  const subjectSvg = isClose
    ? `
      <ellipse cx="400" cy="215" rx="92" ry="112" fill="${p.bg2}" opacity="0.88"/>
      <path d="M240 450 C255 340, 325 315, 400 315 C475 315, 545 340, 560 450 Z" fill="${p.bg2}" opacity="0.92"/>
      <path d="M465 130 C495 165, 502 225, 472 285" stroke="${p.glow}" stroke-width="3" fill="none" opacity="0.72"/>
    `
    : isWide
      ? `
      <rect x="65" y="135" width="95" height="215" fill="${p.bg2}" opacity="0.78"/>
      <rect x="175" y="95" width="75" height="255" fill="${p.bg2}" opacity="0.62"/>
      <rect x="570" y="120" width="120" height="230" fill="${p.bg2}" opacity="0.76"/>
      <line x1="0" y1="350" x2="800" y2="350" stroke="${p.glow}" stroke-width="1.5" opacity="0.45"/>
      <circle cx="385" cy="296" r="14" fill="${p.bg2}"/>
      <path d="M368 350 L376 312 L394 312 L402 350 Z" fill="${p.bg2}"/>
      <ellipse cx="385" cy="356" rx="38" ry="5" fill="${p.glow}" opacity="0.25"/>
    `
      : `
      <rect x="80" y="90" width="210" height="260" rx="2" fill="none" stroke="${p.mid}" stroke-width="1.5" opacity="0.55"/>
      <circle cx="485" cy="182" r="44" fill="${p.bg2}" opacity="0.9"/>
      <path d="M395 450 C404 310, 440 246, 485 246 C530 246, 566 310, 575 450 Z" fill="${p.bg2}" opacity="0.92"/>
      <path d="M446 156 C432 185, 434 218, 452 242" stroke="${p.glow}" stroke-width="2.5" fill="none" opacity="0.65"/>
    `;

  // Motion indicator arrow
  const motionArrow =
    scene.cameraMovement === "Slow Dolly In"
      ? `<path d="M90 390 L145 360 M135 356 L147 359 L142 371" stroke="${p.ink}" stroke-width="1.8" fill="none" opacity="0.75"/>`
      : scene.cameraMovement === "Pan Right" || scene.cameraMovement === "Tracking Shot"
        ? `<path d="M85 385 L155 385 M144 378 L156 385 L144 392" stroke="${p.ink}" stroke-width="1.8" fill="none" opacity="0.75"/>`
        : scene.cameraMovement === "Pan Left"
          ? `<path d="M155 385 L85 385 M96 378 L84 385 L96 392" stroke="${p.ink}" stroke-width="1.8" fill="none" opacity="0.75"/>`
          : scene.cameraMovement === "Crane Up"
            ? `<path d="M105 400 L105 342 M98 352 L105 340 L112 352" stroke="${p.ink}" stroke-width="1.8" fill="none" opacity="0.75"/>`
            : `<rect x="88" y="374" width="22" height="16" fill="none" stroke="${p.ink}" stroke-width="1.5" opacity="0.6"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" data-scene="${scene.sceneNumber}">
  <defs>
    <radialGradient id="keyLight" cx="62%" cy="32%" r="64%">
      <stop offset="0%" stop-color="${p.glow}" stop-opacity="0.36"/>
      <stop offset="55%" stop-color="${p.mid}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${p.bg2}" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#skyGrad)"/>
  <rect width="800" height="450" fill="url(#keyLight)"/>
  <!-- Rule of thirds cinema reticle -->
  <g stroke="${p.ink}" stroke-opacity="0.11" stroke-width="1">
    <line x1="266.6" y1="24" x2="266.6" y2="426"/>
    <line x1="533.3" y1="24" x2="533.3" y2="426"/>
    <line x1="24" y1="150" x2="776" y2="150"/>
    <line x1="24" y1="300" x2="776" y2="300"/>
  </g>
  <!-- Viewfinder corner brackets -->
  <g stroke="${p.glow}" stroke-opacity="0.45" stroke-width="1.5" fill="none">
    <path d="M28 54 L28 28 L54 28"/>
    <path d="M746 28 L772 28 L772 54"/>
    <path d="M28 396 L28 422 L54 422"/>
    <path d="M746 422 L772 422 L772 396"/>
  </g>
  ${subjectSvg}
  ${motionArrow}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
