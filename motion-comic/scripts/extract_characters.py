#!/usr/bin/env python3
"""
สคริปต์ช่วยตัดแบ่งภาพ Character Sheet ตาราง 2x3 (2 แถว x 3 คอลัมน์)
และลบพื้นหลังสีขาวออกเป็นไฟล์ PNG พื้นหลังโปร่งใสแยก 6 ท่าอัตโนมัติ

ตัวอย่างการใช้งาน:
  python scripts/extract_characters.py --input sheet_ton.png --char ton
  python scripts/extract_characters.py --input sheet_pek.png --char pek --names idle,scary_stare,crawl,head_tilt,sad,talking
"""

import argparse
from pathlib import Path
import numpy as np
from PIL import Image

try:
    from rembg import remove as rembg_remove
    HAS_REMBG = True
except ImportError:
    HAS_REMBG = False


DEFAULT_NAMES = {
    "ton": ["idle", "talking", "calculating", "deadpan", "shocked", "smirk"],
    "pek": ["idle", "scary_stare", "crawl", "head_tilt", "sad", "talking"],
    "hiachai": ["smile", "talking", "suspicious", "peeking", "angry", "panicked"],
}


def remove_white_bg_pillow(img: Image.Image, threshold: int = 240) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]

    # Near-white pixels become transparent with smooth anti-aliased falloff
    is_white = (r >= threshold) & (g >= threshold) & (b >= threshold)
    near_white = (r >= threshold - 22) & (g >= threshold - 22) & (b >= threshold - 22) & (~is_white)

    arr[is_white, 3] = 0
    if np.any(near_white):
        lum = (r[near_white].astype(np.float32) + g[near_white] + b[near_white]) / 3.0
        alpha_scale = np.clip((threshold - lum) / 22.0, 0.0, 1.0)
        arr[near_white, 3] = (arr[near_white, 3].astype(np.float32) * alpha_scale).astype(np.uint8)

    return Image.fromarray(arr, "RGBA")


def crop_transparent_padding(img: Image.Image, pad: int = 16) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    left = max(0, bbox[0] - pad)
    top = max(0, bbox[1] - pad)
    right = min(img.width, bbox[2] + pad)
    bottom = min(img.height, bbox[3] + pad)
    return img.crop((left, top, right, bottom))


def extract_sheet(
    input_path: Path,
    output_dir: Path,
    names: list[str],
    rows: int = 2,
    cols: int = 3,
    white_threshold: int = 240,
    use_rembg: bool = True,
) -> None:
    sheet = Image.open(input_path).convert("RGBA")
    cell_w = sheet.width // cols
    cell_h = sheet.height // rows
    output_dir.mkdir(parents=True, exist_ok=True)

    idx = 0
    for r in range(rows):
        for c in range(cols):
            if idx >= len(names):
                break
            box = (c * cell_w, r * cell_h, (c + 1) * cell_w, (r + 1) * cell_h)
            cell = sheet.crop(box)

            if use_rembg and HAS_REMBG:
                cleaned = rembg_remove(cell)
            else:
                cleaned = remove_white_bg_pillow(cell, threshold=white_threshold)

            cleaned = crop_transparent_padding(cleaned)
            out_file = output_dir / f"{names[idx]}.png"
            cleaned.save(out_file, "PNG")
            print(f"  ✓ บันทึก {out_file} ({cleaned.width}x{cleaned.height})")
            idx += 1


def main() -> None:
    parser = argparse.ArgumentParser(description="ตัดแบ่ง Character Sheet 2x3 เป็นไฟล์ PNG พื้นหลังโปร่งใส")
    parser.add_argument("--input", required=True, help="ไฟล์ภาพ Character Sheet ตาราง 2x3")
    parser.add_argument("--char", required=True, choices=["ton", "pek", "hiachai"], help="ชื่อตัวละคร")
    parser.add_argument("--names", default="", help="รายชื่อไฟล์ 6 ท่า คั่นด้วยลูกน้ำ (ถ้าไม่ใส่จะใช้ค่าเริ่มต้น)")
    parser.add_argument("--rows", type=int, default=2, help="จำนวนแถว (ค่าเริ่มต้น 2)")
    parser.add_argument("--cols", type=int, default=3, help="จำนวนคอลัมน์ (ค่าเริ่มต้น 3)")
    parser.add_argument("--threshold", type=int, default=240, help="ค่าความสว่างสีขาวที่จะลบ (0-255)")
    parser.add_argument("--no-rembg", action="store_true", help="ใช้ Pillow ลบพื้นหลังขาวแทน rembg")
    args = parser.parse_args()

    base_dir = Path(__file__).resolve().parent.parent
    out_dir = base_dir / "assets" / "characters" / args.char
    names = [n.strip() for n in args.names.split(",") if n.strip()] or DEFAULT_NAMES[args.char]

    print(f"กำลังแยกภาพตัวละคร {args.char} จาก {args.input}...")
    extract_sheet(
        input_path=Path(args.input),
        output_dir=out_dir,
        names=names,
        rows=args.rows,
        cols=args.cols,
        white_threshold=args.threshold,
        use_rembg=not args.no_rembg,
    )
    print("✅ เสร็จเรียบร้อย!")


if __name__ == "__main__":
    main()
