#!/usr/bin/env python3
"""
รวมไฟล์ EP 1–5 (9:16) เป็นคลิปเต็มเรื่องสำหรับ YouTube (16:9 1920x1080)
พร้อมสร้างไฟล์ YouTube Timestamp Chapters อัตโนมัติ

ตัวอย่าง:
  python scripts/merge_full_movie.py --inputs output/ep1_machine7_full.mp4 output/ep2_machine7_full.mp4 --mode blur-pad
"""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def get_duration(video_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(video_path),
        ],
        text=True,
    ).strip()
    return float(out)


def fmt_yt_time(seconds: float) -> str:
    s = int(round(seconds))
    h = s // 3600
    m = (s % 3600) // 60
    sec = s % 60
    if h > 0:
        return f"{h}:{m:02d}:{sec:02d}"
    return f"{m:02d}:{sec:02d}"


def merge_episodes(
    inputs: list[Path],
    out_mp4: Path,
    chapters_txt: Path,
    mode: str = "blur-pad",
) -> None:
    series_cfg = json.loads((BASE_DIR / "timelines" / "series_config.json").read_text(encoding="utf-8"))
    ep_titles = [ep["title"] for ep in series_cfg.get("episodes", [])]

    chapters: list[str] = ["=== YouTube Chapters: เครื่องที่ 7 ห้ามใช้หลังตีสอง (Full Movie) ==="]
    cursor = 0.0

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp = Path(tmp_str)
        converted: list[Path] = []

        for idx, vid in enumerate(inputs):
            dur = get_duration(vid)
            title = ep_titles[idx] if idx < len(ep_titles) else f"EP {idx + 1}"
            chapters.append(f"{fmt_yt_time(cursor)} {title}")
            cursor += dur

            seg_16_9 = tmp / f"yt_ep_{idx + 1}.mp4"
            if mode == "crop":
                vf = "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,format=yuv420p"
            else:
                # 16:9 blurred sidebars + sharp 9:16 center frame
                vf = (
                    "split[bg][fg];"
                    "[bg]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=25:5,eq=brightness=-0.18[b];"
                    "[fg]scale=-1:1080[f];"
                    "[b][f]overlay=(W-w)/2:0,fps=30,format=yuv420p"
                )

            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(vid),
                    "-vf", vf,
                    "-c:v", "libx264", "-preset", "fast", "-crf", "19",
                    "-c:a", "aac", "-b:a", "192k",
                    str(seg_16_9),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            converted.append(seg_16_9)

        concat_file = tmp / "yt_concat.txt"
        concat_file.write_text("\n".join(f"file '{p.as_posix()}'" for p in converted), encoding="utf-8")
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "concat", "-safe", "0",
                "-i", str(concat_file), "-c", "copy", "-movflags", "+faststart", str(out_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    chapters_txt.parent.mkdir(parents=True, exist_ok=True)
    chapters_txt.write_text("\n".join(chapters) + "\n", encoding="utf-8")
    print(f"✅ รวมคลิปเต็มเรื่อง YouTube เสร็จแล้ว: {out_mp4}")
    print(f"✅ สร้างไฟล์ Chapters แล้ว: {chapters_txt}")


def main() -> None:
    parser = argparse.ArgumentParser(description="รวม EP 1-5 เป็นคลิปเต็ม 16:9 ลง YouTube พร้อม Chapters")
    parser.add_argument("--inputs", nargs="+", required=True, help="รายชื่อไฟล์ MP4 เรียงตามตอน")
    parser.add_argument("--out", default="output/machine7_full_movie_youtube.mp4")
    parser.add_argument("--chapters", default="output/youtube_chapters.txt")
    parser.add_argument("--mode", choices=["blur-pad", "crop"], default="blur-pad")
    args = parser.parse_args()

    merge_episodes(
        inputs=[Path(p) for p in args.inputs],
        out_mp4=(BASE_DIR / args.out) if not Path(args.out).is_absolute() else Path(args.out),
        chapters_txt=(BASE_DIR / args.chapters) if not Path(args.chapters).is_absolute() else Path(args.chapters),
        mode=args.mode,
    )


if __name__ == "__main__":
    main()
