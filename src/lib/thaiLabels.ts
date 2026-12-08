import {
  AspectRatio,
  CameraMovement,
  SceneStatus,
  ShotType,
  VisualStyle,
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
