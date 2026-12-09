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
      "พูดภาษาไทยด้วยน้ำเสียงนักเล่าเรื่องผีมืออาชีพ เสียงทุ้มต่ำ นุ่มลึก จังหวะเนิบช้า เว้นวรรคชวนขนลุกและมีอารมณ์ลุ้นระทึกเหมือนคนจริงกำลังเล่ากลางดึก",
  },
  {
    id: "warm-female",
    label: "นักเล่าเรื่องหญิง (เสียงนุ่ม อบอุ่น)",
    shortLabel: "เล่าเรื่อง (หญิงนุ่ม)",
    geminiVoice: "Aoede",
    stylePrompt:
      "พูดภาษาไทยด้วยน้ำเสียงนักเล่าเรื่องหญิงที่อบอุ่น นุ่มนวล อ่อนโยน มีอารมณ์ร่วม ขึ้นลงน้ำหนักเสียงและเว้นจังหวะหายใจเหมือนมนุษย์จริง",
  },
  {
    id: "cinema-male",
    label: "พากย์หนัง / สารคดี (เสียงชายสุขุม)",
    shortLabel: "พากย์หนัง (ชายสุขุม)",
    geminiVoice: "Fenrir",
    stylePrompt:
      "พูดภาษาไทยด้วยน้ำเสียงผู้บรรยายภาพยนตร์ระดับโรงหนัง เสียงชายทุ้มชัดเจน สุขุม ทรงพลัง เน้นน้ำหนักคำสำคัญและจังหวะดราม่าอย่างเป็นธรรมชาติ",
  },
  {
    id: "bright-modern",
    label: "โฆษณา / รีวิว (เสียงสดใส เป็นกันเอง)",
    shortLabel: "สดใส / โฆษณา",
    geminiVoice: "Zephyr",
    stylePrompt:
      "พูดภาษาไทยด้วยน้ำเสียงสดใส เป็นกันเอง มีชีวิตชีวา ยิ้มในน้ำเสียง จังหวะกระชับชวนฟังเหมือนครีเอเตอร์มืออาชีพ",
  },
];

export const VOICE_EMOTION_CHIPS: Array<{ label: string; prompt: string }> = [
  {
    label: "กระซิบหลอน / ขนลุก",
    prompt: "กระซิบแผ่วเบา เสียงต่ำลึกลับ เนิบช้า เว้นวรรคชวนขนลุกเหมือนมีบางอย่างอยู่ข้างหลัง",
  },
  {
    label: "ตื่นเต้น / ลุ้นระทึก",
    prompt: "น้ำเสียงตึงเครียด ตื่นเต้น หายใจถี่ขึ้นเล็กน้อย เร่งจังหวะแล้วหยุดลุ้นตรงคำสำคัญ",
  },
  {
    label: "ตกใจ / หวาดกลัว",
    prompt: "เสียงสั่นเครือ หวาดผวา ตกใจสุดขีด พูดสะดุดเล็กน้อยเหมือนเพิ่งเห็นสิ่งน่ากลัวต่อหน้า",
  },
  {
    label: "เศร้า / สะเทือนใจ",
    prompt: "น้ำเสียงเศร้าสร้อย แผ่วเบา สั่นเครือเล็กน้อย พูดช้าๆ เหมือนกำลังกลั้นน้ำตา",
  },
  {
    label: "อบอุ่น / ซึ้งกินใจ",
    prompt: "น้ำเสียงนุ่มนวล อบอุ่น อ่อนโยน พูดช้าสบายๆ ให้ความรู้สึกจริงใจและปลอบโยน",
  },
  {
    label: "ดุดัน / ทรงพลัง",
    prompt: "น้ำเสียงจริงจัง หนักแน่น ทรงพลัง เน้นคำชัดทุกพยางค์สไตล์ตัวอย่างภาพยนตร์ฟอร์มยักษ์",
  },
];

export function getVoicePresetConfig(id?: VoicePresetId): VoicePresetConfig {
  return (
    VOICE_PRESET_OPTIONS.find((v) => v.id === id) ?? VOICE_PRESET_OPTIONS[0]
  );
}

export const MOTION_COMIC_CHARACTERS: Array<{
  id: "ton" | "pek" | "hiachai";
  name: string;
  expressions: Array<{ id: string; label: string; url: string }>;
}> = [
  {
    id: "ton",
    name: "ต้น (นักบัญชี)",
    expressions: [
      { id: "idle", label: "ยืนนิ่ง", url: "/motion-comic/characters/ton/idle.png" },
      { id: "talking", label: "พูด", url: "/motion-comic/characters/ton/talking.png" },
      { id: "calculating", label: "กดเครื่องคิดเลข", url: "/motion-comic/characters/ton/calculating.png" },
      { id: "deadpan", label: "หน้าตาย", url: "/motion-comic/characters/ton/deadpan.png" },
      { id: "shocked", label: "ตกใจ", url: "/motion-comic/characters/ton/shocked.png" },
      { id: "smirk", label: "ยิ้มมุมปาก", url: "/motion-comic/characters/ton/smirk.png" },
    ],
  },
  {
    id: "pek",
    name: "พี่เอก (ผีเครื่อง 7)",
    expressions: [
      { id: "idle", label: "ยืนนิ่ง", url: "/motion-comic/characters/pek/idle.png" },
      { id: "scary_stare", label: "จ้องเขม็ง", url: "/motion-comic/characters/pek/scary_stare.png" },
      { id: "head_tilt", label: "เอียงคอ 90°", url: "/motion-comic/characters/pek/head_tilt.png" },
      { id: "crawl", label: "คลานสี่ขา", url: "/motion-comic/characters/pek/crawl.png" },
      { id: "sad", label: "เศร้า / งง", url: "/motion-comic/characters/pek/sad.png" },
      { id: "talking", label: "พูดเสียงสั่น", url: "/motion-comic/characters/pek/talking.png" },
    ],
  },
  {
    id: "hiachai",
    name: "เฮียชัย (เจ้าของตึก)",
    expressions: [
      { id: "smile", label: "ยิ้มหวาน", url: "/motion-comic/characters/hiachai/smile.png" },
      { id: "talking", label: "พูดเตือน", url: "/motion-comic/characters/hiachai/talking.png" },
      { id: "suspicious", label: "มีพิรุธ", url: "/motion-comic/characters/hiachai/suspicious.png" },
      { id: "peeking", label: "แอบส่อง", url: "/motion-comic/characters/hiachai/peeking.png" },
      { id: "angry", label: "โกรธ", url: "/motion-comic/characters/hiachai/angry.png" },
      { id: "panicked", label: "ลนลาน", url: "/motion-comic/characters/hiachai/panicked.png" },
    ],
  },
];
