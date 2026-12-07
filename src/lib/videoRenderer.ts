import { AspectRatio, CameraMovement, Scene } from "./types";
import { generateConceptBoardDataUri } from "./cinemaUtils";

export interface VideoRenderOptions {
  scenes: Scene[];
  aspectRatio: AspectRatio;
  quality: "720p" | "1080p";
  includeSubtitles: boolean;
  includeAmbientAudio: boolean;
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
  const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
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

function drawSubtitleBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number
) {
  const clean = text.trim();
  if (!clean) return;

  const fontSize = Math.max(18, Math.round(height * 0.036));
  const lineHeight = Math.round(fontSize * 1.42);
  const maxBoxWidth = Math.round(width * 0.82);

  ctx.save();
  ctx.font = `500 ${fontSize}px "Noto Sans Thai", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Wrap lines cleanly for both Thai and English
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
  const boxY = height - boxHeight - Math.round(height * 0.055);

  ctx.fillStyle = "rgba(8, 10, 14, 0.72)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 10);
  ctx.fill();

  ctx.fillStyle = "#F6F4EC";
  lines.forEach((line, idx) => {
    const y = boxY + 12 + lineHeight * (idx + 0.5);
    ctx.fillText(line, width / 2, y);
  });

  ctx.restore();
}

function createAmbientAudioStream(durationSec: number): {
  stream: MediaStream;
  cleanup: () => void;
} | null {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const audioCtx = new AudioCtx();
    const dest = audioCtx.createMediaStreamDestination();
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 1.2);
    masterGain.gain.setValueAtTime(
      0.08,
      audioCtx.currentTime + Math.max(1.5, durationSec - 1.2)
    );
    masterGain.gain.exponentialRampToValueAtTime(
      0.0001,
      audioCtx.currentTime + durationSec + 0.2
    );
    masterGain.connect(dest);

    // Warm cinematic D-minor ambient pad (D2, A2, F3)
    const freqs = [73.42, 110.0, 174.61];
    const oscs = freqs.map((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = 380;
      osc.connect(filter);
      filter.connect(masterGain);
      osc.start();
      return osc;
    });

    return {
      stream: dest.stream,
      cleanup: () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        audioCtx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}

/**
 * Renders storyboard scenes into a downloadable HD MP4/WebM video right in the browser.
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
    statusText: "กำลังโหลดภาพทุกฉาก...",
  });

  // Preload all scene frames (falling back to SVG concept board if image fails)
  const loadedImages: HTMLImageElement[] = [];
  for (const scene of scenes) {
    const primarySrc = scene.imageUrl || generateConceptBoardDataUri(scene);
    try {
      loadedImages.push(await loadImageElement(primarySrc));
    } catch {
      loadedImages.push(await loadImageElement(generateConceptBoardDataUri(scene)));
    }
  }

  const totalDuration = scenes.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0);
  const { mimeType, extension } = pickSupportedVideoMimeType();

  const canvasStream = canvas.captureStream(30);
  const audioBundle = includeAmbientAudio ? createAmbientAudioStream(totalDuration) : null;

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...(audioBundle ? audioBundle.stream.getAudioTracks() : []),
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

  const startTimes: number[] = [];
  let cursor = 0;
  for (const sc of scenes) {
    startTimes.push(cursor);
    cursor += Math.max(1, sc.durationSec);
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

        // Determine active scene
        let idx = 0;
        for (let i = 0; i < startTimes.length; i++) {
          if (elapsed >= startTimes[i]) idx = i;
        }

        const scene = scenes[idx];
        const sceneStart = startTimes[idx];
        const sceneDur = Math.max(1, scene.durationSec);
        const sceneElapsed = elapsed - sceneStart;
        const sceneProgress = Math.max(0, Math.min(1, sceneElapsed / sceneDur));

        // Clear background
        ctx.fillStyle = "#08090b";
        ctx.fillRect(0, 0, width, height);

        // Draw previous scene during crossfade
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

        // Draw current scene
        const cam = computeCameraTransform(scene.cameraMovement, sceneProgress);
        const currentAlpha = idx > 0 && sceneElapsed < fadeDuration ? sceneElapsed / fadeDuration : 1;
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

        // Subtle cinema vignette
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, "rgba(0,0,0,0.22)");
        grad.addColorStop(0.5, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.48)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Subtitles
        if (includeSubtitles) {
          const subText = scene.dialogue || scene.title;
          drawSubtitleBox(ctx, subText, width, height);
        }

        // Progress update
        const percent = Math.min(99, Math.round((elapsed / totalDuration) * 100));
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
    audioBundle?.cleanup();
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
  };
}
