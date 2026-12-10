export type AspectRatio = "2.39:1" | "16:9" | "9:16" | "1:1";

export type FrameRate = 24 | 30 | 60;

export type VoicePresetId =
  | "horror-deep"
  | "warm-female"
  | "cinema-male"
  | "bright-modern";

export type VisualStyle =
  | "Neo-Noir Tungsten"
  | "35mm Kodak Grain"
  | "Documentary Natural"
  | "Commercial Minimal"
  | "Anime Cel Cinema"
  | "Monochrome Ink Board";

export type ShotType =
  | "Establishing"
  | "Wide"
  | "Medium"
  | "Medium Close-Up"
  | "Close-Up"
  | "Extreme Close-Up"
  | "Over-the-Shoulder"
  | "POV"
  | "Aerial";

export type CameraMovement =
  | "Static"
  | "Slow Dolly In"
  | "Dolly Out"
  | "Tracking Shot"
  | "Pan Left"
  | "Pan Right"
  | "Crane Up"
  | "Handheld";

export type LensFocal = "18mm" | "24mm" | "35mm" | "50mm" | "85mm" | "135mm";

export type SceneStatus = "draft" | "approved" | "locked";

export type CharacterPosition = "left" | "center" | "right";
export type CharacterTransition = "pop" | "slide";
export type CharacterMotion =
  | "idle-breathe"
  | "talk-bounce"
  | "walk-in"
  | "float-ghost"
  | "shake-scared"
  | "none";

export interface SceneCharacter {
  id: string;
  name: string;
  imageUrl: string;
  xPercent: number;
  yPercent: number;
  scalePercent: number;
  flipX?: boolean;
  transition?: CharacterTransition;
  motion?: CharacterMotion;
}

export interface Scene {
  id: string;
  sceneNumber: number;
  slugline: string;
  title: string;
  action: string;
  dialogue: string;
  voicePrompt?: string;
  soundCue: string;
  visualPrompt: string;
  shotType: ShotType;
  cameraMovement: CameraMovement;
  lens: LensFocal;
  lighting: string;
  durationSec: number;
  imageUrl?: string;
  characterImageUrl?: string;
  characterPosition?: CharacterPosition;
  characterTransition?: CharacterTransition;
  characters?: SceneCharacter[];
  paletteSeed: "amber" | "slate" | "crimson" | "emerald" | "monochrome";
  status: SceneStatus;
}

export interface Project {
  id: string;
  title: string;
  subtitle?: string;
  logline: string;
  genre: string;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  visualStyle: VisualStyle;
  voiceStylePrompt?: string;
  motionComicMode?: boolean;
  scriptContent: string;
  scenes: Scene[];
  updatedAt: string;
  createdAt: string;
}

export type WorkspaceTab = "storyboard" | "script";

export interface AIScriptRequest {
  premise: string;
  genre: string;
  visualStyle: VisualStyle;
  sceneCount: number;
  targetDurationSec?: number;
  language: "th" | "en";
}

export interface AIScriptResponse {
  mode: "gemini" | "studio-engine";
  title: string;
  logline: string;
  scriptContent: string;
  scenes: Omit<Scene, "id">[];
}

export interface AIStoryboardRequest {
  sceneTitle: string;
  slugline: string;
  action: string;
  visualStyle: VisualStyle;
  language: "th" | "en";
}

export interface AIStoryboardResponse {
  mode: "gemini" | "studio-engine";
  visualPrompt: string;
  shotType: ShotType;
  cameraMovement: CameraMovement;
  lens: LensFocal;
  lighting: string;
  soundCue: string;
  directorNotes: string;
}
