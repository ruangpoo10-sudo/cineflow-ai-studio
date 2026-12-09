# 🎬 เครื่องที่ 7 ห้ามใช้หลังตีสอง — Motion Comic Automation Studio

โปรเจกต์ Python สำหรับผลิตและเรนเดอร์คลิปเล่าเรื่องแนว **Motion Comic 9:16** อัตโนมัติ (สไตล์ `@naijong.mp4` / Zhang Dongdong) สำหรับ TikTok (ตอนละ 4–5 นาที) และมัดรวม 5 ตอนลง YouTube (16:9 พร้อม Chapters)

---

## 📁 โครงสร้างโฟลเดอร์

```text
motion-comic/
├── assets/
│   ├── backgrounds/         # ฉากหลัง 8 ฉาก (.png/.jpg หรือ .mp4)
│   ├── characters/
│   │   ├── ton/             # ต้น (idle, talking, calculating, deadpan, shocked, smirk)
│   │   ├── pek/             # พี่เอก (idle, scary_stare, crawl, head_tilt, sad, talking)
│   │   └── hiachai/         # เฮียชัย (smile, talking, suspicious, peeking, angry, panicked)
│   ├── audio/               # ep1_machine7_voiceover.wav และ ambience.mp3
│   ├── sfx/                 # calculator_beep.wav, light_flicker.wav, neck_crack.wav, washer_beep.wav, tension_drone.wav
│   └── fonts/               # ฟอนต์ไทย NotoSansThai-Bold.ttf หรือ Kanit-Bold.ttf
├── timelines/
│   ├── series_config.json   # ข้อมูลซีรีส์ 5 ตอนจบ + สเปกภาพ/เสียง
│   └── ep1_timeline.json    # คิวภาพ-เสียง-ซับไตเติล EP 1 ครบ 5 ช่วง (0:00–4:30)
├── scripts/
│   ├── create_placeholders.py   # สร้างภาพ/เสียง Placeholder ทดสอบระบบทันที
│   ├── extract_characters.py    # ตัดแบ่ง Character Sheet 2x3 + ลบพื้นขาวเป็น PNG โปร่งใส
│   ├── generate_subtitles.py    # สร้างซับไทย .ass (จาก JSON หรือ faster-whisper)
│   ├── render_episode.py        # เรนเดอร์คลิป 9:16 (--preview / --full)
│   └── merge_full_movie.py      # รวม EP 1–5 เป็น 16:9 YouTube + Chapters
├── output/
├── requirements.txt
└── colab_runner.ipynb
```

---

## 🚀 วิธีใช้งานบนเครื่อง (Local)

### 1. ติดตั้งโปรแกรมและไลบรารี
```bash
cd motion-comic
pip install -r requirements.txt
# ต้องมี ffmpeg ในเครื่อง (macOS: brew install ffmpeg | Ubuntu: sudo apt install ffmpeg)
```

### 2. สร้างไฟล์ Placeholder เพื่อทดสอบทันที
```bash
python3 scripts/create_placeholders.py
```

### 3. ทดสอบเรนเดอร์ EP 1
- **โหมดพรีวิวเร็ว (540x960):**
  ```bash
  python3 scripts/render_episode.py --timeline timelines/ep1_timeline.json --preview
  ```
- **โหมดเต็ม (1080x1920, 30 fps, H.264 MP4):**
  ```bash
  python3 scripts/render_episode.py --timeline timelines/ep1_timeline.json --full
  ```

### 4. ตัดแบ่ง Character Sheet 2x3 (เมื่อมีภาพตัวละครจริง)
```bash
python3 scripts/extract_characters.py --input ton_sheet.png --char ton
python3 scripts/extract_characters.py --input pek_sheet.png --char pek
python3 scripts/extract_characters.py --input hiachai_sheet.png --char hiachai
```

### 5. ถอดซับไตเติลจากไฟล์เสียงจริงด้วย AI (ไม่บังคับ)
```bash
python3 scripts/generate_subtitles.py --audio assets/audio/ep1_machine7_voiceover.wav --out output/ep1.ass
```

### 6. รวม EP 1–5 ลง YouTube (16:9 พร้อม Chapters)
```bash
python3 scripts/merge_full_movie.py \
  --inputs output/ep1_machine7_full.mp4 output/ep2_machine7_full.mp4 output/ep3_machine7_full.mp4 output/ep4_machine7_full.mp4 output/ep5_machine7_full.mp4 \
  --mode blur-pad
```

---

## ☁️ วิธีใช้งานบน Google Colab
เปิดไฟล์ `colab_runner.ipynb` บน Google Colab แล้วกดรันทีละ Cell ตามลำดับได้เลยครับ
