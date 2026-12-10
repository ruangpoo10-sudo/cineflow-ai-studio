import { AspectRatio, CameraMovement, Scene, SceneCharacter, VoicePresetId } from "./types";
import {
  generateConceptBoardDataUri,
  getSceneCharacters,
  getTimedSubtitleChunk,
} from "./cinemaUtils";
import {
  createAudioContext,
  extractSpokenLine,
  fetchAIVoiceoverAudioBuffer,
  scheduleCinemaScore,
} from "./audioEngine";

export interface VideoRenderOptions {
  scenes: Scene[];
  aspectRatio: AspectRatio;
  quality: "720p" | "1080p";
  includeSubtitles: boolean;
  includeAmbientAudio: boolean;
  includeVoiceover?: boolean;
  motionComicMode?: boolean;
  voicePreset?: VoicePresetId;
  voiceStylePrompt?: string;
  geminiKey?: string;
  audioCtx?: AudioContext | null;
  canvas: HTMLCanvasElement;
  signal?: AbortSignal;
  onProgress?: (progress: {
    percent: number;
    sceneIndex: number;
    totalScenes: number;
    statusText: string;
  }) => void;
}

export interface VideoRenderResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: "mp4" | "webm";
  durationSec: number;
  hasVoiceover: boolean;
  hasMusic: boolean;
  voiceModel?: string;
  voiceError?: string;
}

export function getVideoDimensions(
  ratio: AspectRatio,
  quality: "720p" | "1080p"
): { width: number; height: number } {
  const high = quality === "1080p";
  switch (ratio) {
    case "2.39:1":
      return high ? { width: 1920, height: 804 } : { width: 1280, height: 536 };
    case "16:9":
      return high ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
    case "9:16":
      return high ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
    case "1:1":
      return high ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  }
}

export function pickSupportedVideoMimeType(): {
  mimeType: string;
  extension: "mp4" | "webm";
} {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("เบราว์เซอร์นี้ไม่รองรับการสร้างไฟล์วิดีโอ (MediaRecorder)");
  }

  const candidates: Array<{ mime: string; ext: "mp4" | "webm" }> = [
    { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];

  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, extension: c.ext };
    }
  }

  return { mimeType: "", extension: "webm" };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load scene frame"));
    img.src = src;
  });
}

function computeCameraTransform(
  movement: CameraMovement,
  progress: number
): { scale: number; tx: number; ty: number } {
  const ease =
    progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
  switch (movement) {
    case "Slow Dolly In":
      return { scale: 1 + ease * 0.12, tx: 0, ty: -ease * 0.015 };
    case "Dolly Out":
      return { scale: 1.12 - ease * 0.12, tx: 0, ty: 0 };
    case "Pan Right":
    case "Tracking Shot":
      return { scale: 1.1, tx: -0.04 + ease * 0.08, ty: 0 };
    case "Pan Left":
      return { scale: 1.1, tx: 0.04 - ease * 0.08, ty: 0 };
    case "Crane Up":
      return { scale: 1.1, tx: 0, ty: 0.035 - ease * 0.07 };
    case "Handheld":
      return {
        scale: 1.06,
        tx: Math.sin(progress * Math.PI * 5) * 0.008,
        ty: Math.cos(progress * Math.PI * 4) * 0.008,
      };
    default:
      return { scale: 1.02 + ease * 0.02, tx: 0, ty: 0 };
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  scale: number,
  tx: number,
  ty: number,
  alpha: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = width / Math.max(1, height);

  let drawW = width;
  let drawH = height;
  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
  } else {
    drawW = width;
    drawH = width / imgRatio;
  }

  drawW *= scale;
  drawH *= scale;

  const x = (width - drawW) / 2 + tx * width;
  const y = (height - drawH) / 2 + ty * height;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(img, x, y, drawW, drawH);
  ctx.restore();
}

function drawCharacterOverlay(
  ctx: CanvasRenderingContext2D,
  charImg: HTMLImageElement,
  charCfg: SceneCharacter,
  width: number,
  height: number,
  sceneElapsed: number,
  alpha: number
) {
  const charH = height * (Math.max(15, Math.min(100, charCfg.scalePercent)) / 100);
  const aspect = charImg.naturalWidth / Math.max(1, charImg.naturalHeight);
  const charW = charH * aspect;

  const baseX = width * (charCfg.xPercent / 100) - charW / 2;
  const baseY = height - charH - height * (charCfg.yPercent / 100);
  let dx = baseX;
  let dy = baseY;
  let rotRad = 0;

  if (charCfg.transition === "slide" && sceneElapsed < 0.22) {
    dx += (1 - sceneElapsed / 0.22) * (width * 0.08);
  } else if (sceneElapsed < 0.18) {
    dy += (1 - sceneElapsed / 0.18) * (height * 0.025);
  }

  const motion = charCfg.motion || "talk-bounce";
  if (motion === "talk-bounce") {
    const wave = Math.sin(sceneElapsed * Math.PI * 2.1);
    dy -= Math.abs(wave) * (charH * 0.032);
    rotRad = wave * 0.024;
  } else if (motion === "idle-breathe") {
    const wave = Math.sin(sceneElapsed * Math.PI * 0.8);
    dy -= (wave * 0.5 + 0.5) * (charH * 0.018);
    rotRad = wave * 0.01;
  } else if (motion === "walk-in") {
    const walkT = Math.min(1, sceneElapsed / 1.4);
    dx -= (1 - walkT) * (width * 0.26);
    if (walkT < 1) {
      dy -= Math.abs(Math.sin(sceneElapsed * Math.PI * 2.5)) * (charH * 0.035);
      rotRad = Math.sin(sceneElapsed * Math.PI * 2.5) * 0.03;
    } else {
      dy -= (Math.sin(sceneElapsed * Math.PI * 0.8) * 0.5 + 0.5) * (charH * 0.015);
    }
  } else if (motion === "float-ghost") {
    dy -= (Math.sin(sceneElapsed * Math.PI * 0.72) * 0.5 + 0.5) * (charH * 0.045);
    dx += Math.sin(sceneElapsed * Math.PI * 0.45) * (charW * 0.03);
    rotRad = Math.sin(sceneElapsed * Math.PI * 0.5) * 0.028;
  } else if (motion === "shake-scared") {
    dx += Math.sin(sceneElapsed * Math.PI * 14) * (charW * 0.016);
    dy += Math.cos(sceneElapsed * Math.PI * 11) * (charH * 0.01);
    rotRad = Math.sin(sceneElapsed * Math.PI * 12) * 0.03;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.filter = "brightness(0.90)";
  // Pivot around bottom-center of character so feet stay grounded while body moves
  ctx.translate(dx + charW / 2, dy + charH);
  if (rotRad !== 0) ctx.rotate(rotRad);
  if (charCfg.flipX) ctx.scale(-1, 1);
  ctx.drawImage(charImg, -charW / 2, -charH, charW, charH);
  ctx.restore();
}

function drawWhiteVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  ctx.save();
  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.hypot(cx, cy);
  const grad = ctx.createRadialGradient(cx, cy, outerR * 0.58, cx, cy, outerR);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(1, "rgba(255,255,255,0.28)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawSubtitleBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  motionComicMode = false
) {
  const clean = text.trim();
  if (!clean) return;

  const fontSize = Math.max(18, Math.round(height * 0.036));
  const lineHeight = Math.round(fontSize * 1.42);
  const maxBoxWidth = Math.round(width * 0.82);

  ctx.save();
  ctx.font = `600 ${fontSize}px "Noto Sans Thai", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const rawLines = clean.split(/\r?\n/);
  const wrapped: string[] = [];
  for (const raw of rawLines) {
    if (ctx.measureText(raw).width <= maxBoxWidth) {
      wrapped.push(raw);
    } else {
      let current = "";
      for (const ch of Array.from(raw)) {
        const next = current + ch;
        if (ctx.measureText(next).width > maxBoxWidth && current.length > 0) {
          wrapped.push(current);
          current = ch;
        } else {
          current = next;
        }
      }
      if (current) wrapped.push(current);
    }
  }

  const lines = wrapped.slice(0, 3);
  const boxHeight = lines.length * lineHeight + 24;
  const boxWidth = Math.min(
    maxBoxWidth + 44,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + 48
  );
  const boxX = (width - boxWidth) / 2;
  const bottomRatio = motionComicMode ? 0.14 : 0.055;
  const boxY = height - boxHeight - Math.round(height * bottomRatio);

  if (!motionComicMode) {
    ctx.fillStyle = "rgba(8, 10, 14, 0.74)";
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 10);
    ctx.fill();
  }

  lines.forEach((line, idx) => {
    const y = boxY + 12 + lineHeight * (idx + 0.5);
    if (motionComicMode) {
      ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.14));
      ctx.strokeStyle = "rgba(0, 0, 0, 0.92)";
      ctx.strokeText(line, width / 2, y);
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(line, width / 2, y);
  });

  ctx.restore();
}

/**
 * Renders storyboard scenes into a downloadable HD MP4/WebM video right in the browser
 * with audible cinema music and natural Gemini AI voiceover synced to each scene.
 */
export async function renderStoryboardToVideo(
  options: VideoRenderOptions
): Promise<VideoRenderResult> {
  const {
    scenes,
    aspectRatio,
    quality,
    includeSubtitles,
    includeAmbientAudio,
    includeVoiceover = false,
    motionComicMode = false,
    voicePreset = "horror-deep",
    voiceStylePrompt,
    geminiKey,
    audioCtx: providedCtx,
    canvas,
    signal,
    onProgress,
  } = options;

  if (scenes.length === 0) {
    throw new Error("ไม่มีฉากสำหรับสร้างวิดีโอ");
  }

  const { width, height } = getVideoDimensions(aspectRatio, quality);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("ไม่สามารถเริ่มตัวเรนเดอร์ภาพได้");
  }

  onProgress?.({
    percent: 2,
    sceneIndex: 0,
    totalScenes: scenes.length,
    statusText: "กำลังโหลดภาพฉากและตัวละคร...",
  });

  const loadedImages: HTMLImageElement[] = [];
  const loadedCharacters: Array<Array<{ img: HTMLImageElement; cfg: SceneCharacter }>> = [];
  for (const scene of scenes) {
    const primarySrc = scene.imageUrl || generateConceptBoardDataUri(scene);
    try {
      loadedImages.push(await loadImageElement(primarySrc));
    } catch {
      loadedImages.push(await loadImageElement(generateConceptBoardDataUri(scene)));
    }

    const sceneChars = getSceneCharacters(scene);
    const charEntries: Array<{ img: HTMLImageElement; cfg: SceneCharacter }> = [];
    for (const cfg of sceneChars) {
      try {
        const img = await loadImageElement(cfg.imageUrl);
        charEntries.push({ img, cfg });
      } catch {
        // skip unloaded character image
      }
    }
    loadedCharacters.push(charEntries);
  }

  // Prepare Web Audio mixer (must resume for iOS Safari)
  let audioCtx: AudioContext | null = null;
  let ownedAudioCtx = false;
  let audioStreamDest: MediaStreamAudioDestinationNode | null = null;
  let hasVoiceover = false;
  let hasMusic = false;
  let voiceModel: string | undefined;
  let voiceError: string | undefined;

  if (includeAmbientAudio || includeVoiceover) {
    audioCtx = providedCtx ?? createAudioContext();
    ownedAudioCtx = !providedCtx;
    if (audioCtx) {
      if (audioCtx.state === "suspended") {
        await audioCtx.resume().catch(() => {});
      }
      audioStreamDest = audioCtx.createMediaStreamDestination();
    }
  }

  // Natural Gemini 3.8 AI Voiceover synthesis per scene (cached!)
  const voiceBuffers: Array<AudioBuffer | null> = scenes.map(() => null);
  if (includeVoiceover && audioCtx) {
    for (let i = 0; i < scenes.length; i++) {
      if (signal?.aborted) throw new Error("ยกเลิกการสร้างวิดีโอแล้ว");
      const line = extractSpokenLine(scenes[i].dialogue || "");
      if (!line) continue;
      onProgress?.({
        percent: 4 + Math.round((i / scenes.length) * 14),
        sceneIndex: i,
        totalScenes: scenes.length,
        statusText: `กำลังสร้างเสียงพากย์ธรรมชาติ ฉากที่ ${i + 1}/${scenes.length}...`,
      });
      const combinedPrompt = [scenes[i].voicePrompt?.trim(), voiceStylePrompt?.trim()]
        .filter(Boolean)
        .join(" · ");
      const res = await fetchAIVoiceoverAudioBuffer(audioCtx, line, {
        voicePreset,
        voicePrompt: combinedPrompt || undefined,
        geminiKey,
      });
      if (res.buffer) {
        voiceBuffers[i] = res.buffer;
        hasVoiceover = true;
        if (!voiceModel && res.model) voiceModel = res.model;
      } else if (res.error) {
        voiceError = res.error;
      }
    }
  }

  // Auto-sync each scene's duration so narration NEVER cuts off mid-sentence (0.25s lead-in + 0.85s natural pause)
  const effectiveDurations = scenes.map((sc, idx) => {
    const baseDur = Math.max(1, sc.durationSec);
    const voiceBuf = voiceBuffers[idx];
    if (voiceBuf && voiceBuf.duration > 0) {
      return Math.max(baseDur, Math.ceil((voiceBuf.duration + 1.1) * 10) / 10);
    }
    return baseDur;
  });

  const totalDuration = effectiveDurations.reduce((sum, d) => sum + d, 0);
  const startTimes: number[] = [];
  let cursor = 0;
  for (const dur of effectiveDurations) {
    startTimes.push(cursor);
    cursor += dur;
  }

  const { mimeType, extension } = pickSupportedVideoMimeType();
  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...(audioStreamDest ? audioStreamDest.stream.getAudioTracks() : []),
  ]);

  const recorder = mimeType
    ? new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: quality === "1080p" ? 5_000_000 : 2_800_000,
      })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    };
    recorder.onerror = () => reject(new Error("เกิดข้อผิดพลาดระหว่างบันทึกวิดีโอ"));
  });

  recorder.start(250);

  // Schedule audible cinema piano/pad score (ducked gently under voice) & natural voiceovers
  if (audioCtx && audioStreamDest) {
    const audioStart = audioCtx.currentTime + 0.05;
    if (includeAmbientAudio) {
      scheduleCinemaScore(audioCtx, audioStreamDest, totalDuration, hasVoiceover ? 0.16 : 0.34);
      hasMusic = true;
    }

    if (hasVoiceover) {
      voiceBuffers.forEach((buf, idx) => {
        if (!buf || !audioCtx || !audioStreamDest) return;
        const src = audioCtx.createBufferSource();
        const vGain = audioCtx.createGain();
        vGain.gain.value = 1.08;
        src.buffer = buf;
        src.connect(vGain);
        vGain.connect(audioStreamDest);
        src.start(audioStart + startTimes[idx] + 0.25);
      });
    }
  }

  const startTimestamp = performance.now();
  const fadeDuration = 0.45;

  try {
    await new Promise<void>((resolve, reject) => {
      const renderFrame = (now: number) => {
        if (signal?.aborted) {
          reject(new Error("ยกเลิกการสร้างวิดีโอแล้ว"));
          return;
        }

        const elapsed = (now - startTimestamp) / 1000;
        if (elapsed >= totalDuration) {
          resolve();
          return;
        }

        let idx = 0;
        for (let i = 0; i < startTimes.length; i++) {
          if (elapsed >= startTimes[i]) idx = i;
        }

        const scene = scenes[idx];
        const sceneStart = startTimes[idx];
        const sceneDur = effectiveDurations[idx];
        const sceneElapsed = elapsed - sceneStart;
        const sceneProgress = Math.max(0, Math.min(1, sceneElapsed / sceneDur));

        ctx.fillStyle = "#08090b";
        ctx.fillRect(0, 0, width, height);

        if (idx > 0 && sceneElapsed < fadeDuration) {
          const prevScene = scenes[idx - 1];
          const prevCam = computeCameraTransform(prevScene.cameraMovement, 1);
          drawCoverImage(
            ctx,
            loadedImages[idx - 1],
            width,
            height,
            prevCam.scale,
            prevCam.tx,
            prevCam.ty,
            1 - sceneElapsed / fadeDuration
          );
        }

        const cam = computeCameraTransform(scene.cameraMovement, sceneProgress);
        const currentAlpha =
          idx > 0 && sceneElapsed < fadeDuration ? sceneElapsed / fadeDuration : 1;
        drawCoverImage(
          ctx,
          loadedImages[idx],
          width,
          height,
          cam.scale,
          cam.tx,
          cam.ty,
          currentAlpha
        );

        for (const entry of loadedCharacters[idx] || []) {
          drawCharacterOverlay(
            ctx,
            entry.img,
            entry.cfg,
            width,
            height,
            sceneElapsed,
            currentAlpha
          );
        }

        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, "rgba(0,0,0,0.22)");
        grad.addColorStop(0.5, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.48)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        if (motionComicMode) {
          drawWhiteVignette(ctx, width, height);
        }

        if (includeSubtitles) {
          const voiceBuf = voiceBuffers[idx];
          const subProgress =
            voiceBuf && voiceBuf.duration > 0
              ? Math.max(0, Math.min(1, (sceneElapsed - 0.25) / voiceBuf.duration))
              : sceneProgress;
          const subText = getTimedSubtitleChunk(scene.dialogue || scene.title, subProgress);
          drawSubtitleBox(ctx, subText, width, height, motionComicMode);
        }

        const percent = Math.min(99, 18 + Math.round((elapsed / totalDuration) * 81));
        onProgress?.({
          percent,
          sceneIndex: idx,
          totalScenes: scenes.length,
          statusText: `กำลังสร้างวิดีโอ ฉากที่ ${idx + 1}/${scenes.length} (${percent}%)`,
        });

        requestAnimationFrame(renderFrame);
      };

      requestAnimationFrame(renderFrame);
    });
  } finally {
    if (recorder.state !== "inactive") {
      recorder.stop();
    }
    if (ownedAudioCtx && audioCtx) {
      audioCtx.close().catch(() => {});
    }
  }

  const blob = await recordingFinished;
  const url = URL.createObjectURL(blob);

  onProgress?.({
    percent: 100,
    sceneIndex: scenes.length - 1,
    totalScenes: scenes.length,
    statusText: "สร้างวิดีโอเสร็จสมบูรณ์!",
  });

  return {
    blob,
    url,
    mimeType: mimeType || "video/webm",
    extension,
    durationSec: totalDuration,
    hasVoiceover,
    hasMusic,
    voiceModel,
    voiceError: hasVoiceover ? undefined : voiceError,
  };
}
