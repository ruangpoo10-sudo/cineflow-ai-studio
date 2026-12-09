#!/usr/bin/env python3
"""
สคริปต์เรนเดอร์ Motion Comic ตอนละ 4–5 นาที (9:16 H.264 MP4)
รองรับทั้งโหมด --preview (540x960 เร็ว) และ --full (1080x1920, 30 fps)

คุณสมบัติครบตามสเปก:
  - Ken Burns Effect (ซูมเข้า-ออกช้าๆ 1.00 -> 1.08) บนฉากหลัง (.png/.jpg/.mp4)
  - วางตัวละคร PNG ทับฉากหลัง สลับท่าทางทุก 4–6 วินาที พร้อม Brightness -10% + Pop-in/Slide-in
  - White Vignette (ขอบฟุ้งสีขาวบางๆ) รอบเฟรมทั้งคลิป
  - ฝังซับไตเติลไทย .ass (สีขาว ขอบดำบางๆ ใน TikTok Safe Zone)
  - มิกซ์เสียงพากย์ (รองรับปรับสปีด atempo=1.2 รักษาโทนเสียง) + Ambience -24 dB + ตัดเงียบ 0.5 วิก่อนมุก + SFX ตามเวลา

ตัวอย่างการใช้งาน:
  python scripts/render_episode.py --timeline timelines/ep1_timeline.json --preview
  python scripts/render_episode.py --timeline timelines/ep1_timeline.json --full
"""

import argparse
import json
import os
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image

from generate_subtitles import build_ass_from_cues

BASE_DIR = Path(__file__).resolve().parent.parent


def resolve_asset(rel_or_name: str, folder: str, exts: list[str]) -> Path | None:
    p = BASE_DIR / rel_or_name
    if p.exists():
        return p
    for ext in exts:
        cand = BASE_DIR / folder / f"{rel_or_name}{ext}"
        if cand.exists():
            return cand
    return None


def create_white_vignette_png(out_path: Path, width: int, height: int) -> Path:
    y, x = np.ogrid[:height, :width]
    nx = (x - width / 2.0) / (width / 2.0)
    ny = (y - height / 2.0) / (height / 2.0)
    dist = np.sqrt(nx * nx + ny * ny)
    # Soft white mist around outer border
    alpha = np.clip((dist - 0.72) / 0.55, 0.0, 1.0) ** 1.8
    alpha_u8 = (alpha * 115).astype(np.uint8)

    rgba = np.zeros((height, width, 4), dtype=np.uint8)
    rgba[:, :, 0] = 255
    rgba[:, :, 1] = 255
    rgba[:, :, 2] = 255
    rgba[:, :, 3] = alpha_u8
    Image.fromarray(rgba, "RGBA").save(out_path, "PNG")
    return out_path


def find_thai_font_name() -> str:
    fonts_dir = BASE_DIR / "assets" / "fonts"
    for f in fonts_dir.glob("*.ttf"):
        if "kanit" in f.stem.lower():
            return "Kanit"
    return "Noto Sans Thai"


def build_audio_track(
    timeline: dict,
    total_duration: float,
    speed: float,
    out_audio_path: Path,
) -> Path | None:
    audio_cfg = timeline.get("audio", {})
    vo_rel = audio_cfg.get("voiceover", "")
    amb_rel = audio_cfg.get("ambience", "")
    amb_db = float(audio_cfg.get("ambience_db", -24))
    punchline_mutes = timeline.get("punchline_mutes", [])
    sfx_list = timeline.get("sfx", [])

    vo_path = BASE_DIR / vo_rel if vo_rel else None
    amb_path = BASE_DIR / amb_rel if amb_rel else None

    inputs: list[str] = []
    filter_parts: list[str] = []
    mix_labels: list[str] = []
    idx = 0

    if vo_path and vo_path.exists():
        inputs.extend(["-i", str(vo_path)])
        atempo_chain = ""
        if abs(speed - 1.0) > 0.01:
            atempo_chain = f",atempo={speed:.3f}"
        filter_parts.append(
            f"[{idx}:a]aresample=44100,atrim=0:{total_duration:.2f},asetpts=PTS-STARTPTS{atempo_chain}[vo]"
        )
        mix_labels.append("[vo]")
        idx += 1

    if amb_path and amb_path.exists():
        inputs.extend(["-stream_loop", "-1", "-i", str(amb_path)])
        # Build volume expression with 0.5s punchline mutes
        mute_conds = []
        for pm in punchline_mutes:
            ms = float(pm["start"]) / max(0.5, speed)
            md = float(pm.get("duration", 0.5))
            if ms < total_duration:
                mute_conds.append(f"between(t,{ms:.2f},{ms + md:.2f})")
        vol_expr = f"volume={amb_db}dB"
        if mute_conds:
            cond = "+".join(mute_conds)
            vol_expr = f"volume='if({cond},0,1)':eval=frame,volume={amb_db}dB"

        filter_parts.append(
            f"[{idx}:a]aresample=44100,atrim=0:{total_duration:.2f},asetpts=PTS-STARTPTS,{vol_expr}[amb]"
        )
        mix_labels.append("[amb]")
        idx += 1

    for s_idx, sfx in enumerate(sfx_list):
        sfx_path = BASE_DIR / sfx["file"]
        t_sec = float(sfx["time"]) / max(0.5, speed)
        if not sfx_path.exists() or t_sec >= total_duration:
            continue
        vol = float(sfx.get("volume", 0.8))
        delay_ms = int(t_sec * 1000)
        inputs.extend(["-i", str(sfx_path)])
        lbl = f"[sfx{s_idx}]"
        filter_parts.append(
            f"[{idx}:a]aresample=44100,volume={vol:.2f},adelay={delay_ms}|{delay_ms}[{lbl.strip('[]')}]"
        )
        mix_labels.append(lbl)
        idx += 1

    if not mix_labels:
        return None

    if len(mix_labels) == 1:
        filter_parts.append(f"{mix_labels[0]}acopy[aout]")
    else:
        filter_parts.append(
            f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[aout]"
        )

    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[aout]",
        "-t", f"{total_duration:.2f}",
        "-c:a", "aac", "-b:a", "192k",
        str(out_audio_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return out_audio_path


def render_cue_segment(
    cue: dict,
    duration: float,
    width: int,
    height: int,
    fps: int,
    vignette_path: Path,
    out_segment: Path,
) -> None:
    bg_name = cue["background"]
    bg_path = resolve_asset(bg_name, "assets/backgrounds", [".mp4", ".png", ".jpg", ".jpeg"])
    if not bg_path:
        raise FileNotFoundError(f"ไม่พบไฟล์ฉากหลัง: {bg_name}")

    char_id = cue.get("character", "ton")
    expr = cue.get("expression", "idle")
    char_path = resolve_asset(f"{char_id}/{expr}", "assets/characters", [".png"])
    if not char_path:
        char_path = resolve_asset(f"{char_id}/idle", "assets/characters", [".png"])

    is_video_bg = bg_path.suffix.lower() == ".mp4"
    frames = max(1, int(round(duration * fps)))
    ken_burns = cue.get("ken_burns", "in")
    zoom_expr = (
        f"1.0+0.08*(on/{frames})" if ken_burns == "in" else f"1.08-0.08*(on/{frames})"
    )

    inputs: list[str] = []
    if is_video_bg:
        inputs.extend(["-stream_loop", "-1", "-t", f"{duration:.2f}", "-i", str(bg_path)])
    else:
        inputs.extend(["-loop", "1", "-t", f"{duration:.2f}", "-i", str(bg_path)])

    filter_parts: list[str] = []
    if is_video_bg:
        filter_parts.append(
            f"[0:v]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},fps={fps},format=rgba[bg]"
        )
    else:
        # Smooth Ken Burns zoom 1.00 <-> 1.08
        up_w, up_h = width * 2, height * 2
        filter_parts.append(
            f"[0:v]scale={up_w}:{up_h}:force_original_aspect_ratio=increase,crop={up_w}:{up_h},"
            f"zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={width}x{height}:fps={fps},format=rgba[bg]"
        )

    current_video = "[bg]"
    in_idx = 1

    if char_path and char_path.exists():
        inputs.extend(["-loop", "1", "-t", f"{duration:.2f}", "-i", str(char_path)])
        char_h = int(height * 0.56)
        pos = cue.get("position", "center")
        if pos == "left":
            x_base = f"{int(width * 0.04)}"
        elif pos == "right":
            x_base = f"{int(width * 0.96)}-w"
        else:
            x_base = "(W-w)/2"

        transition = cue.get("transition", "pop")
        if transition == "slide":
            x_expr = f"if(lt(t,0.22), ({x_base}) + (1-t/0.22)*90, {x_base})"
            y_expr = f"H-h-{int(height * 0.14)}"
        else:
            # Subtle pop-in bounce
            x_expr = x_base
            y_expr = f"if(lt(t,0.18), H-h-{int(height * 0.14)} + (1-t/0.18)*36, H-h-{int(height * 0.14)})"

        # Brightness -10% so character blends naturally with moody 2D background
        filter_parts.append(
            f"[{in_idx}:v]scale=-1:{char_h},eq=brightness=-0.10,format=rgba[ch]"
        )
        filter_parts.append(
            f"{current_video}[ch]overlay=x='{x_expr}':y='{y_expr}':shortest=1[with_char]"
        )
        current_video = "[with_char]"
        in_idx += 1

    # Overlay White Vignette
    inputs.extend(["-loop", "1", "-t", f"{duration:.2f}", "-i", str(vignette_path)])
    filter_parts.append(f"{current_video}[{in_idx}:v]overlay=0:0:shortest=1,format=yuv420p[vout]")

    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[vout]",
        "-t", f"{duration:.2f}",
        "-r", str(fps),
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "20",
        str(out_segment),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def render_episode(
    timeline_path: Path,
    preview: bool = False,
    max_duration: float | None = None,
    speed_override: float | None = None,
    output_override: Path | None = None,
) -> Path:
    timeline = json.loads(timeline_path.read_text(encoding="utf-8"))
    ep_num = timeline.get("episode", 1)
    audio_cfg = timeline.get("audio", {})
    speed = speed_override if speed_override is not None else float(audio_cfg.get("voice_speed", 1.2))

    width, height = (540, 960) if preview else (1080, 1920)
    fps = 24 if preview else 30

    cues = timeline.get("cues", [])
    if not cues:
        raise ValueError("ไม่พบรายการ cues ในไฟล์ timeline")

    # Adjust cue durations by voice speed
    scaled_cues: list[dict] = []
    for cue in cues:
        s = float(cue["start"]) / max(0.5, speed)
        e = float(cue["end"]) / max(0.5, speed)
        if max_duration is not None and s >= max_duration:
            break
        if max_duration is not None and e > max_duration:
            e = max_duration
        if e - s >= 0.2:
            scaled_cues.append({**cue, "_s": s, "_e": e, "_dur": e - s})

    total_duration = sum(c["_dur"] for c in scaled_cues)
    suffix = "preview" if preview else "full"
    out_mp4 = output_override or (BASE_DIR / "output" / f"ep{ep_num}_machine7_{suffix}.mp4")
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp = Path(tmp_str)
        vignette_path = create_white_vignette_png(tmp / "vignette.png", width, height)

        # 1. Generate Thai .ass subtitles
        ass_path = tmp / f"ep{ep_num}.ass"
        build_ass_from_cues(
            cues,
            ass_path,
            width=width,
            height=height,
            font_name=find_thai_font_name(),
            speed=speed,
        )

        # 2. Render each cue segment with Ken Burns + Character PNG + Vignette
        seg_files: list[Path] = []
        print(f"🎬 กำลังเรนเดอร์ EP {ep_num} ({width}x{height} @ {fps}fps, {len(scaled_cues)} ช็อต, ~{total_duration:.1f} วิ)...")
        for i, cue in enumerate(scaled_cues):
            seg_path = tmp / f"seg_{i:03d}.mp4"
            render_cue_segment(cue, cue["_dur"], width, height, fps, vignette_path, seg_path)
            seg_files.append(seg_path)
            if (i + 1) % 5 == 0 or i + 1 == len(scaled_cues):
                print(f"  ✓ เรนเดอร์ภาพแล้ว {i + 1}/{len(scaled_cues)} ช็อต")

        concat_list = tmp / "concat.txt"
        concat_list.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in seg_files),
            encoding="utf-8",
        )
        video_only = tmp / "video_only.mp4"
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "concat", "-safe", "0",
                "-i", str(concat_list), "-c", "copy", str(video_only),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        # 3. Mix Voiceover (atempo=1.2) + Ambience (-24dB + 0.5s mute) + SFX
        audio_mix = build_audio_track(timeline, total_duration, speed, tmp / "audio_mix.m4a")

        # 4. Burn Thai .ass subtitles + combine final MP4
        fonts_dir = BASE_DIR / "assets" / "fonts"
        ass_escaped = str(ass_path).replace("\\", "/").replace(":", "\\:")
        fonts_escaped = str(fonts_dir).replace("\\", "/").replace(":", "\\:")
        vf_sub = f"ass='{ass_escaped}':fontsdir='{fonts_escaped}'"

        final_cmd = ["ffmpeg", "-y", "-i", str(video_only)]
        if audio_mix and audio_mix.exists():
            final_cmd.extend(["-i", str(audio_mix)])
        final_cmd.extend(["-vf", vf_sub, "-c:v", "libx264", "-preset", "medium" if not preview else "veryfast", "-crf", "19" if not preview else "24"])
        if audio_mix and audio_mix.exists():
            final_cmd.extend(["-map", "0:v:0", "-map", "1:a:0", "-c:a", "copy", "-shortest"])
        final_cmd.extend(["-movflags", "+faststart", str(out_mp4)])

        subprocess.run(final_cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    print(f"✅ เรนเดอร์เสร็จสมบูรณ์: {out_mp4}")
    return out_mp4


def main() -> None:
    parser = argparse.ArgumentParser(description="เรนเดอร์คลิป Motion Comic 9:16 อัตโนมัติ")
    parser.add_argument("--timeline", required=True, help="ไฟล์คิว JSON เช่น timelines/ep1_timeline.json")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--preview", action="store_true", help="โหมดพรีวิว 540p เรนเดอร์เร็ว")
    mode.add_argument("--full", action="store_true", help="โหมดเต็ม 1080x1920 30fps")
    parser.add_argument("--max-duration", type=float, default=None, help="จำกัดความยาวทดสอบ (วินาที)")
    parser.add_argument("--speed", type=float, default=None, help="ปรับความเร็วเสียงพากย์ (เช่น 1.2)")
    parser.add_argument("--out", default=None, help="ระบุไฟล์ MP4 ปลายทาง")
    args = parser.parse_args()

    render_episode(
        timeline_path=(BASE_DIR / args.timeline) if not Path(args.timeline).is_absolute() else Path(args.timeline),
        preview=args.preview or (not args.full),
        max_duration=args.max_duration,
        speed_override=args.speed,
        output_override=Path(args.out) if args.out else None,
    )


if __name__ == "__main__":
    main()
