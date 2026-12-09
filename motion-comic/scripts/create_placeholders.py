#!/usr/bin/env python3
"""
สร้างไฟล์ Placeholder (ฉากหลัง 8 ฉาก, ตัวละคร PNG พื้นหลังโปร่งใส 3 ตัว, เสียงพากย์, Ambience และ SFX)
เพื่อให้สามารถทดสอบเรนเดอร์ EP 1 ได้ทันทีก่อนวาดภาพ/อัดเสียงจริง
"""

import math
import os
import struct
import subprocess
import wave
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = Path(__file__).resolve().parent.parent
BG_DIR = BASE_DIR / "assets" / "backgrounds"
CHAR_DIR = BASE_DIR / "assets" / "characters"
AUDIO_DIR = BASE_DIR / "assets" / "audio"
SFX_DIR = BASE_DIR / "assets" / "sfx"
FONTS_DIR = BASE_DIR / "assets" / "fonts"


def ensure_dirs() -> None:
    for d in [BG_DIR, AUDIO_DIR, SFX_DIR, FONTS_DIR, BASE_DIR / "output"]:
        d.mkdir(parents=True, exist_ok=True)
    for ch in ["ton", "pek", "hiachai"]:
        (CHAR_DIR / ch).mkdir(parents=True, exist_ok=True)


def create_background_placeholders() -> None:
    specs = [
        ("bg_01_storefront_night", (18, 22, 34), (42, 54, 78), "01: หน้าร้านซักผ้า 24 ชม. (กลางคืน)"),
        ("bg_02_interior_7machines", (20, 26, 36), (52, 68, 86), "02: ภายในร้าน 7 เครื่อง (เครื่อง 7 เก่าสุด)"),
        ("bg_03_counter_cctv", (16, 24, 30), (38, 72, 68), "03: มุมเคาน์เตอร์ + จอ CCTV"),
        ("bg_04_machine7_closeup", (24, 18, 22), (76, 44, 48), "04: โคลสอัปฝาเครื่องซักผ้าเครื่องที่ 7"),
        ("bg_05_back_corridor", (14, 14, 18), (48, 42, 38), "05: ซอกแคบหลังเครื่อง + ประตูล็อก"),
        ("bg_06_back_pit", (12, 18, 20), (34, 52, 46), "06: ลานบ่อพักน้ำเทปูนหลังตึก"),
        ("bg_07_cctv_alley_4am", (10, 16, 14), (32, 64, 48), "07: กล้องวงจรปิดหน้าร้าน 04:00 น."),
        ("bg_08_interior_morning", (54, 44, 32), (140, 110, 74), "08: ภายในร้านตอนเช้า (โทนอบอุ่น)"),
    ]
    w, h = 1080, 1920
    for name, c_top, c_bot, label in specs:
        out_path = BG_DIR / f"{name}.png"
        if out_path.exists():
            continue
        img = Image.new("RGB", (w, h))
        draw = ImageDraw.Draw(img)
        for y in range(h):
            t = y / max(1, h - 1)
            r = int(c_top[0] * (1 - t) + c_bot[0] * t)
            g = int(c_top[1] * (1 - t) + c_bot[1] * t)
            b = int(c_top[2] * (1 - t) + c_bot[2] * t)
            draw.line([(0, y), (w, y)], fill=(r, g, b))

        # Simple architectural lines so Ken Burns motion is clearly visible
        draw.rectangle([80, 340, w - 80, h - 380], outline=(255, 255, 255, 50), width=4)
        for i in range(1, 7):
            x = 120 + i * 130
            draw.rectangle([x, 960, x + 95, 1180], outline=(180, 195, 210), width=4)
            draw.ellipse([x + 15, 995, x + 80, 1060], outline=(160, 185, 210), width=3)

        draw.text((90, 260), label, fill=(230, 232, 238))
        img.save(out_path, "PNG")


def draw_stick_character(
    out_path: Path,
    shirt_color: tuple[int, int, int],
    skin_color: tuple[int, int, int],
    char_id: str,
    expression: str,
) -> None:
    if out_path.exists():
        return
    w, h = 720, 1080
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    cx = w // 2

    # Black outline legs
    draw.line([(cx - 42, 730), (cx - 52, 980)], fill=(18, 18, 22, 255), width=18)
    draw.line([(cx + 42, 730), (cx + 52, 980)], fill=(18, 18, 22, 255), width=18)

    # Capsule torso
    draw.rounded_rectangle(
        [cx - 95, 450, cx + 95, 760],
        radius=64,
        fill=(*shirt_color, 255),
        outline=(18, 18, 22, 255),
        width=12,
    )

    # Stick arms (pose varies slightly by expression)
    if expression in ("scary_stare", "crawl", "shocked", "panicked"):
        draw.line([(cx - 92, 510), (cx - 190, 410)], fill=(18, 18, 22, 255), width=16)
        draw.line([(cx + 92, 510), (cx + 190, 410)], fill=(18, 18, 22, 255), width=16)
    elif expression in ("calculating", "smirk"):
        draw.line([(cx - 92, 510), (cx - 165, 620)], fill=(18, 18, 22, 255), width=16)
        draw.line([(cx + 92, 510), (cx + 150, 580)], fill=(18, 18, 22, 255), width=16)
    else:
        draw.line([(cx - 92, 510), (cx - 160, 680)], fill=(18, 18, 22, 255), width=16)
        draw.line([(cx + 92, 510), (cx + 160, 680)], fill=(18, 18, 22, 255), width=16)

    # Round head
    head_offset_x = 22 if expression == "head_tilt" else 0
    hx = cx + head_offset_x
    draw.ellipse(
        [hx - 125, 200, hx + 125, 450],
        fill=(*skin_color, 255),
        outline=(18, 18, 22, 255),
        width=12,
    )

    # Eyes
    eye_y = 315
    if char_id == "pek":
        # Dark eye bags
        draw.ellipse([hx - 62, eye_y - 18, hx - 22, eye_y + 22], fill=(45, 42, 52, 180))
        draw.ellipse([hx + 22, eye_y - 18, hx + 62, eye_y + 22], fill=(45, 42, 52, 180))
    draw.ellipse([hx - 50, eye_y - 10, hx - 30, eye_y + 10], fill=(18, 18, 22, 255))
    draw.ellipse([hx + 30, eye_y - 10, hx + 50, eye_y + 10], fill=(18, 18, 22, 255))

    # Character props / details
    if char_id == "ton":
        # Round glasses
        draw.ellipse([hx - 70, eye_y - 28, hx - 12, eye_y + 28], outline=(20, 20, 24, 255), width=7)
        draw.ellipse([hx + 12, eye_y - 28, hx + 70, eye_y + 28], outline=(20, 20, 24, 255), width=7)
        draw.line([(hx - 12, eye_y), (hx + 12, eye_y)], fill=(20, 20, 24, 255), width=6)
        # Calculator in hand
        draw.rectangle([cx + 115, 560, cx + 195, 665], fill=(60, 68, 82, 255), outline=(18, 18, 22, 255), width=6)
    elif char_id == "hiachai":
        # Thin mustache
        draw.arc([hx - 40, 355, hx + 40, 385], start=190, end=350, fill=(25, 22, 20, 255), width=7)

    # Mouth by expression
    if expression in ("talking", "shocked", "panicked"):
        draw.ellipse([hx - 20, 375, hx + 20, 410], fill=(40, 20, 20, 255))
    elif expression in ("smile", "smirk"):
        draw.arc([hx - 35, 360, hx + 35, 405], start=15, end=165, fill=(18, 18, 22, 255), width=7)
    else:
        draw.line([(hx - 28, 390), (hx + 28, 390)], fill=(18, 18, 22, 255), width=7)

    img.save(out_path, "PNG")


def create_character_placeholders() -> None:
    characters = {
        "ton": ((92, 134, 168), (242, 214, 192), ["idle", "talking", "calculating", "deadpan", "shocked", "smirk"]),
        "pek": ((68, 72, 78), (218, 222, 226), ["idle", "scary_stare", "crawl", "head_tilt", "sad", "talking"]),
        "hiachai": ((166, 124, 58), (236, 204, 178), ["smile", "talking", "suspicious", "peeking", "angry", "panicked"]),
    }
    for char_id, (shirt, skin, expressions) in characters.items():
        for expr in expressions:
            draw_stick_character(CHAR_DIR / char_id / f"{expr}.png", shirt, skin, char_id, expr)


def write_sine_wav(path: Path, duration_sec: float, freq: float, volume: float = 0.2) -> None:
    if path.exists():
        return
    sr = 24000
    n_samples = int(sr * duration_sec)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for i in range(n_samples):
            t = i / sr
            env = min(1.0, t * 20.0) * min(1.0, max(0.0, (duration_sec - t) * 15.0))
            val = int(32767 * volume * env * math.sin(2 * math.pi * freq * t))
            frames.extend(struct.pack("<h", max(-32768, min(32767, val))))
        wf.writeframes(bytes(frames))


def create_audio_placeholders() -> None:
    # Placeholder voiceover (270s quiet pulse track so full EP 1 timing tests accurately)
    vo_wav = AUDIO_DIR / "ep1_machine7_voiceover.wav"
    if not vo_wav.exists():
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "lavfi",
                "-i", "sine=frequency=220:sample_rate=24000:duration=270",
                "-af", "volume=0.03",
                str(vo_wav),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    amb_mp3 = AUDIO_DIR / "ambience.mp3"
    if not amb_mp3.exists():
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "lavfi",
                "-i", "anoisesrc=color=brown:sample_rate=24000:duration=280",
                "-af", "lowpass=f=420,volume=0.18",
                str(amb_mp3),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    write_sine_wav(SFX_DIR / "washer_beep.wav", 0.35, 1180.0, 0.30)
    write_sine_wav(SFX_DIR / "calculator_beep.wav", 0.25, 1650.0, 0.28)
    write_sine_wav(SFX_DIR / "light_flicker.wav", 0.60, 120.0, 0.35)
    write_sine_wav(SFX_DIR / "neck_crack.wav", 0.22, 185.0, 0.45)
    write_sine_wav(SFX_DIR / "tension_drone.wav", 2.40, 82.0, 0.35)


def main() -> None:
    ensure_dirs()
    create_background_placeholders()
    create_character_placeholders()
    create_audio_placeholders()
    print("✅ สร้างไฟล์ Placeholder ครบทุกโฟลเดอร์เรียบร้อยแล้ว!")


if __name__ == "__main__":
    main()
