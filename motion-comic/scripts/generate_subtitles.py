#!/usr/bin/env python3
"""
สร้างไฟล์ซับไตเติลภาษาไทย .ass (สีขาว ขอบดำบางๆ ใน TikTok Safe Zone)
รองรับ 2 โหมด:
  1. จากไฟล์คิว JSON (timelines/ep1_timeline.json) -> แม่นยำ 100% ตามบท
  2. ถอดเสียงอัตโนมัติจากไฟล์ .wav ด้วย faster-whisper (ภาษาไทย 'th')

ตัวอย่าง:
  python scripts/generate_subtitles.py --timeline timelines/ep1_timeline.json --out output/ep1.ass
  python scripts/generate_subtitles.py --audio assets/audio/ep1_machine7_voiceover.wav --out output/ep1.ass
"""

import argparse
import json
from pathlib import Path


ASS_HEADER = """[Script Info]
Title: Machine #7 Thai Subtitles
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font},{fontsize},&H00FFFFFF,&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,{outline},1,2,64,64,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def sec_to_ass_time(seconds: float) -> str:
    s = max(0.0, float(seconds))
    h = int(s // 3600)
    m = int((s % 3600) // 60)
    sec = s % 60
    return f"{h}:{m:02d}:{sec:05.2f}"


def wrap_thai_lines(text: str, max_chars: int = 28) -> str:
    words = text.strip().split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip() if cur else w
        if len(cand) > max_chars and cur:
            lines.append(cur)
            cur = w
        else:
            cur = cand
    if cur:
        lines.append(cur)
    return r"\N".join(lines[:3])


def build_ass_from_cues(
    cues: list[dict],
    out_path: Path,
    width: int = 1080,
    height: int = 1920,
    font_name: str = "Noto Sans Thai",
    speed: float = 1.0,
) -> Path:
    scale = height / 1920.0
    fontsize = max(24, int(54 * scale))
    outline = max(2, int(3.5 * scale))
    margin_v = int(320 * scale)  # TikTok bottom-center Safe Zone above caption/buttons

    lines = [
        ASS_HEADER.format(
            width=width,
            height=height,
            font=font_name,
            fontsize=fontsize,
            outline=outline,
            margin_v=margin_v,
        )
    ]

    for cue in cues:
        text = str(cue.get("subtitle", "")).strip()
        if not text:
            continue
        start = float(cue["start"]) / max(0.5, speed)
        end = float(cue["end"]) / max(0.5, speed)
        formatted = wrap_thai_lines(text, max_chars=28)
        lines.append(
            f"Dialogue: 0,{sec_to_ass_time(start)},{sec_to_ass_time(end)},Default,,0,0,0,,{formatted}\n"
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("".join(lines), encoding="utf-8")
    return out_path


def generate_from_whisper(
    audio_path: Path,
    out_path: Path,
    width: int = 1080,
    height: int = 1920,
    font_name: str = "Noto Sans Thai",
    model_size: str = "small",
) -> Path:
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise RuntimeError(
            "ไม่พบ faster-whisper กรุณาติดตั้งด้วย: pip install faster-whisper"
        ) from exc

    model = WhisperModel(model_size, device="auto", compute_type="int8")
    segments, _ = model.transcribe(str(audio_path), language="th", vad_filter=True)
    cues = [
        {"start": seg.start, "end": seg.end, "subtitle": seg.text.strip()}
        for seg in segments
        if seg.text.strip()
    ]
    return build_ass_from_cues(cues, out_path, width=width, height=height, font_name=font_name)


def main() -> None:
    parser = argparse.ArgumentParser(description="สร้างซับไตเติลภาษาไทย .ass สำหรับ Motion Comic")
    parser.add_argument("--timeline", help="ไฟล์คิว JSON (เช่น timelines/ep1_timeline.json)")
    parser.add_argument("--audio", help="ไฟล์เสียง .wav สำหรับถอดเสียงด้วย faster-whisper")
    parser.add_argument("--out", required=True, help="ไฟล์ .ass ปลายทาง")
    parser.add_argument("--font", default="Noto Sans Thai", help="ชื่อฟอนต์ไทย")
    parser.add_argument("--width", type=int, default=1080)
    parser.add_argument("--height", type=int, default=1920)
    parser.add_argument("--speed", type=float, default=1.0)
    args = parser.parse_args()

    out_path = Path(args.out)
    if args.timeline:
        data = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
        build_ass_from_cues(
            data.get("cues", []),
            out_path,
            width=args.width,
            height=args.height,
            font_name=args.font,
            speed=args.speed,
        )
        print(f"✅ สร้างซับไตเติลจาก Timeline แล้ว: {out_path}")
    elif args.audio:
        generate_from_whisper(
            Path(args.audio),
            out_path,
            width=args.width,
            height=args.height,
            font_name=args.font,
        )
        print(f"✅ ถอดเสียงและสร้างซับไตเติลด้วย faster-whisper แล้ว: {out_path}")
    else:
        raise SystemExit("กรุณาระบุ --timeline หรือ --audio อย่างใดอย่างหนึ่ง")


if __name__ == "__main__":
    main()
