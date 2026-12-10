import {
  AspectRatio,
  CameraMovement,
  FrameRate,
  Project,
  Scene,
  SceneCharacter,
  ShotType,
} from "./types";

/**
 * Returns the normalized list of characters in a scene (supports both legacy
 * single-character fields and the multi-character `characters` array).
 */
export function getSceneCharacters(scene: Scene): SceneCharacter[] {
  if (scene.characters && scene.characters.length > 0) {
    return scene.characters;
  }
  if (scene.characterImageUrl) {
    const xPercent =
      scene.characterPosition === "left"
        ? 25
        : scene.characterPosition === "right"
          ? 75
          : 50;
    return [
      {
        id: `${scene.id}-char-0`,
        name: "ตัวละครหลัก",
        imageUrl: scene.characterImageUrl,
        xPercent,
        yPercent: 8,
        scalePercent: 56,
        flipX: false,
        transition: scene.characterTransition || "pop",
        motion: "talk-bounce",
      },
    ];
  }
  return [];
}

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
 * Splits a multi-sentence narration/dialogue cleanly into timed subtitle chunks
 * based on normalized scene progress (0..1) so longer 10s scenes remain easy to read.
 */
export function getTimedSubtitleChunk(text: string, progress: number): string {
  const clean = text.trim();
  if (!clean) return "";
  if (clean.length <= 75) return clean;

  // Strip speaker label on first line if present for cleaner subtitle chunks
  const rawLines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let body = clean;
  if (rawLines.length > 1 && rawLines[0].length <= 24 && !/[.!?]/.test(rawLines[0])) {
    body = rawLines.slice(1).join(" ");
  } else {
    body = rawLines.join(" ");
  }

  // Split by Thai/English sentence breaks or commas/spaces into balanced chunks (~55-75 chars)
  const segments = body
    .split(/(?<=[.!?…])\s+|(?<=\s)(?=แต่|แล้ว|ก่อนที่|จนกระทั่ง|ทันใดนั้น|สุดท้าย)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buf = "";
  for (const seg of segments) {
    if (!buf) {
      buf = seg;
    } else if ((buf + " " + seg).length <= 82) {
      buf = `${buf} ${seg}`;
    } else {
      chunks.push(buf);
      buf = seg;
    }
  }
  if (buf) chunks.push(buf);

  // If still a single very long chunk (e.g. Thai without spaces/punctuation), split cleanly in halves/thirds
  if (chunks.length === 1 && chunks[0].length > 95) {
    const str = chunks[0];
    const parts = Math.min(3, Math.ceil(str.length / 72));
    const step = Math.ceil(str.length / parts);
    const manual: string[] = [];
    for (let i = 0; i < str.length; i += step) {
      manual.push(str.slice(i, i + step).trim());
    }
    const clamped = Math.max(0, Math.min(0.9999, progress));
    return manual[Math.floor(clamped * manual.length)] || str;
  }

  const clamped = Math.max(0, Math.min(0.9999, progress));
  return chunks[Math.floor(clamped * chunks.length)] || body;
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

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" data-scene="${scene.sceneNumber}">
  <defs>
    <radialGradient id="keyLight" cx="50%" cy="46%" r="65%">
      <stop offset="0%" stop-color="${p.glow}" stop-opacity="0.24"/>
      <stop offset="55%" stop-color="${p.mid}" stop-opacity="0.22"/>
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
    <line x1="266.6" y1="28" x2="266.6" y2="422"/>
    <line x1="533.3" y1="28" x2="533.3" y2="422"/>
    <line x1="28" y1="150" x2="772" y2="150"/>
    <line x1="28" y1="300" x2="772" y2="300"/>
  </g>
  <!-- Viewfinder corner brackets -->
  <g stroke="${p.glow}" stroke-opacity="0.45" stroke-width="1.6" fill="none">
    <path d="M30 58 L30 30 L58 30"/>
    <path d="M742 30 L770 30 L770 58"/>
    <path d="M30 392 L30 420 L58 420"/>
    <path d="M742 420 L770 420 L770 392"/>
  </g>
  <!-- Subtle center viewfinder cross -->
  <g stroke="${p.glow}" stroke-opacity="0.32" stroke-width="1.2">
    <line x1="384" y1="225" x2="416" y2="225"/>
    <line x1="400" y1="209" x2="400" y2="241"/>
    <circle cx="400" cy="225" r="34" fill="none" stroke-dasharray="4 6"/>
  </g>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
