import {
  AspectRatio,
  CameraMovement,
  SceneStatus,
  ShotType,
  VisualStyle,
  VoicePresetId,
} from "./types";

export const SHOT_TYPE_LABELS: Record<ShotType, string> = {
  Establishing: "ภาพเปิดสถานที่ (Establishing)",
  Wide: "ภาพมุมกว้าง (Wide)",
  Medium: "ภาพระยะกลาง (Medium)",
  "Medium Close-Up": "ภาพครึ่งตัวใกล้ (Medium Close-Up)",
  "Close-Up": "ภาพโคลสอัพ (Close-Up)",
  "Extreme Close-Up": "ภาพเจาะใกล้มาก (Extreme Close-Up)",
  "Over-the-Shoulder": "ภาพข้ามไหล่ (Over-the-Shoulder)",
  POV: "ภาพมุมมองตัวละคร (POV)",
  Aerial: "ภาพมุมสูง / โดรน (Aerial)",
};

export const SHOT_TYPE_SHORT: Record<ShotType, string> = {
  Establishing: "เปิดฉาก",
  Wide: "มุมกว้าง",
  Medium: "ระยะกลาง",
  "Medium Close-Up": "ครึ่งตัวใกล้",
  "Close-Up": "โคลสอัพ",
  "Extreme Close-Up": "เจาะใกล้มาก",
  "Over-the-Shoulder": "ข้ามไหล่",
  POV: "มุมมองตัวละคร",
  Aerial: "มุมสูง",
};

export const CAMERA_MOVE_LABELS: Record<CameraMovement, string> = {
  Static: "กล้องนิ่ง",
  "Slow Dolly In": "ซูมเข้าช้าๆ (Dolly In)",
  "Dolly Out": "ถอยออกช้าๆ (Dolly Out)",
  "Tracking Shot": "เคลื่อนตามตัวละคร (Tracking)",
  "Pan Left": "แพนกล้องซ้าย",
  "Pan Right": "แพนกล้องขวา",
  "Crane Up": "ยกกล้องขึ้นสูง (Crane Up)",
  Handheld: "กล้องถือสั่นไหว (Handheld)",
};

export const CAMERA_MOVE_SHORT: Record<CameraMovement, string> = {
  Static: "กล้องนิ่ง",
  "Slow Dolly In": "ซูมเข้าช้าๆ",
  "Dolly Out": "ถอยออก",
  "Tracking Shot": "ตามตัวละคร",
  "Pan Left": "แพนซ้าย",
  "Pan Right": "แพนขวา",
  "Crane Up": "ยกกล้องขึ้น",
  Handheld: "แฮนด์เฮลด์",
};

export const VISUAL_STYLE_LABELS: Record<VisualStyle, string> = {
  "Neo-Noir Tungsten": "ฟิล์มกลางคืนแสงอบอุ่น (Neo-Noir)",
  "35mm Kodak Grain": "ฟิล์ม 35 มม. คลาสสิก",
  "Documentary Natural": "สารคดีแสงธรรมชาติ",
  "Commercial Minimal": "โฆษณามินิมอลหรูหรา",
  "Anime Cel Cinema": "อนิเมะภาพยนตร์",
  "Monochrome Ink Board": "ขาวดำลายเส้นสตอรี่บอร์ด",
};

export const ASPECT_RATIO_LABELS: Record<AspectRatio, string> = {
  "2.39:1": "2.39:1 จอภาพยนตร์",
  "16:9": "16:9 แนวนอน (YouTube)",
  "9:16": "9:16 แนวตั้ง (TikTok/Reels)",
  "1:1": "1:1 จัตุรัส (IG)",
};

export const SCENE_STATUS_LABELS: Record<SceneStatus, string> = {
  draft: "แบบร่าง",
  approved: "อนุมัติแล้ว",
  locked: "ล็อกฉากแล้ว",
};

export const GENRE_OPTIONS = [
  { value: "Horror / Ghost Story", label: "สยองขวัญ / เรื่องเล่าผี" },
  { value: "Neo-Noir Drama", label: "ดราม่า / ภาพยนตร์กลางคืน" },
  { value: "Sci-Fi Thriller", label: "ไซไฟ / ระทึกขวัญ" },
  { value: "Brand Commercial", label: "โฆษณาสินค้า / แบรนด์" },
  { value: "Music Video", label: "มิวสิกวิดีโอ (MV)" },
  { value: "Documentary Short", label: "สารคดีสั้น / เล่าเรื่อง" },
  { value: "Romantic Slice of Life", label: "โรแมนติก / อบอุ่นหัวใจ" },
];

export interface VoicePresetConfig {
  id: VoicePresetId;
  label: string;
  shortLabel: string;
  geminiVoice: string;
  stylePrompt: string;
}

export const VOICE_PRESET_OPTIONS: VoicePresetConfig[] = [
  {
    id: "horror-deep",
    label: "เล่าเรื่องผี / ลึกลับ (เสียงชายทุ้มนุ่ม)",
    shortLabel: "เล่าเรื่องผี (ชายทุ้ม)",
    geminiVoice: "Charon",
    stylePrompt:
      "พูดด้วยน้ำเสียงนักเล่าเรื่องผีและเรื่องลึกลับมืออาชีพ เสียงทุ้มนุ่ม ลึก จังหวะเนิบช้า เว้นวรรคชวนลุ้นและเป็นธรรมชาติเหมือนคนจริงกำลังเล่าให้เพื่อนฟังยามดึก ห้ามอ่านแบบหุ่นยนต์:",
  },
  {
    id: "warm-female",
    label: "นักเล่าเรื่องหญิง (เสียงนุ่ม อบอุ่น)",
    shortLabel: "เล่าเรื่อง (หญิงนุ่ม)",
    geminiVoice: "Aoede",
    stylePrompt:
      "พูดด้วยน้ำเสียงนักเล่าเรื่องหญิงที่อบอุ่น นุ่มนวล อ่อนโยน ชัดถ้อยชัดคำ มีอารมณ์ร่วมและจังหวะหายใจที่เป็นธรรมชาติเหมือนมนุษย์จริง:",
  },
  {
    id: "cinema-male",
    label: "พากย์หนัง / สารคดี (เสียงชายสุขุม)",
    shortLabel: "พากย์หนัง (ชายสุขุม)",
    geminiVoice: "Fenrir",
    stylePrompt:
      "พูดด้วยน้ำเสียงผู้บรรยายภาพยนตร์และสารคดีระดับโรงหนัง เสียงชายทุ้มชัดเจน สุขุม น่าเชื่อถือ ทรงพลัง และจังหวะเป็นธรรมชาติ:",
  },
  {
    id: "bright-modern",
    label: "โฆษณา / รีวิว (เสียงสดใส เป็นกันเอง)",
    shortLabel: "สดใส / โฆษณา",
    geminiVoice: "Zephyr",
    stylePrompt:
      "พูดด้วยน้ำเสียงสดใส เป็นกันเอง ทันสมัย จังหวะกระชับชวนฟังเหมือนครีเอเตอร์มืออาชีพเล่าเรื่องอย่างเป็นธรรมชาติ:",
  },
];

export function getVoicePresetConfig(id?: VoicePresetId): VoicePresetConfig {
  return (
    VOICE_PRESET_OPTIONS.find((v) => v.id === id) ?? VOICE_PRESET_OPTIONS[0]
  );
}
