import { INITIAL_PROJECTS, MACHINE7_MOTION_COMIC_PROJECT } from "./seedData";
import { Project } from "./types";

const STORAGE_KEY = "cineflow_ai_studio_projects_v1";
const HF_TOKEN_KEY = "cineflow_ai_studio_hf_token_v1";
const GEMINI_KEY_STORAGE = "cineflow_ai_studio_gemini_key_v1";

export function loadGeminiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function saveGeminiKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // ignore
  }
}

export function loadHfToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(HF_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function saveHfToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = token.trim();
    if (clean) {
      window.localStorage.setItem(HF_TOKEN_KEY, clean);
    } else {
      window.localStorage.removeItem(HF_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadProjects(): Project[] {
  if (typeof window === "undefined") return INITIAL_PROJECTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROJECTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const list = parsed as Project[];
      const hasMachine7 = list.some((p) => p.id === MACHINE7_MOTION_COMIC_PROJECT.id);
      return hasMachine7 ? list : [MACHINE7_MOTION_COMIC_PROJECT, ...list];
    }
    return INITIAL_PROJECTS;
  } catch {
    return INITIAL_PROJECTS;
  }
}

export function saveProjects(projects: Project[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Compresses large generated PNG data URIs into crisp 1280px JPEG data URIs
 * so multiple AI-generated storyboard frames persist safely inside localStorage.
 */
export function compressImageDataUri(dataUri: string, maxWidth = 1280): Promise<string> {
  if (typeof window === "undefined" || !dataUri.startsWith("data:image/")) {
    return Promise.resolve(dataUri);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUri);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      } catch {
        resolve(dataUri);
      }
    };
    img.onerror = () => resolve(dataUri);
    img.src = dataUri;
  });
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
