# CineFlow AI Studio

**CineFlow AI Studio** คือเว็บแอปพลิเคชันสำหรับงาน Pre-Production ด้านภาพยนตร์และวิดีโอด้วย AI — ผสานการเขียนสคริปต์ (Script Writer), การสร้างและจัดการสตอรี่บอร์ด (Visual Storyboard), การวางแผนมุมกล้อง/เลนส์/แสง และเครื่องเล่น Animatic Timeline ไว้ในเวิร์กสเปซสไตล์ Cinema Darkroom เดียวกัน

---

## ฟีเจอร์หลัก (Core Features)

- **Project Management (จัดการโปรเจกต์)**
  - สร้าง ค้นหา ทำสำเนา ลบ นำเข้า (`.json`) และส่งออกโปรเจกต์
  - กำหนดสเปกกล้องต่อโปรเจกต์: Aspect Ratio (`2.39:1`, `16:9`, `9:16`, `1:1`), Frame Rate (`24 / 30 / 60 fps`), และ Visual Style / LUT preset
  - บันทึกข้อมูลอัตโนมัติในเบราว์เซอร์ (`localStorage`) พร้อมโปรเจกต์ตัวอย่าง 2 เรื่อง (*Monsoon Amber — ฝนสีอำพัน* และ *Kuro Roast*)
- **AI Script Writer (เขียนสคริปต์และแตกฉากด้วย AI)**
  - ตัวแก้ไขบทภาพยนตร์สไตล์ Fountain รองรับภาษาไทยและอังกฤษ พร้อมคำนวณจำนวนฉาก คำ และความยาวรวมอัตโนมัติ
  - **AI Script Director** (`/api/ai/script`): สร้างสคริปต์พร้อมแตกฉาก มุมกล้อง บทพูด และ Visual Prompt จากเรื่องย่อได้ทันที
  - ปุ่ม **Sync → Storyboard** สำหรับแปลงสคริปต์ให้เป็นการ์ดสตอรี่บอร์ดในคลิกเดียว
- **Visual Storyboard & Scene Inspector (สตอรี่บอร์ดและผู้ช่วยกำกับภาพ)**
  - มุมมองแบบ Grid และ Shot List พร้อมจัดลำดับฉาก (ย้ายซ้าย/ขวา), ทำสำเนา, ลบ, กรองตามสถานะ (`Draft`, `Approved`, `Locked`) และ Sequence Timeline ด้านล่าง
  - **Scene Inspector**: ปรับแต่ง Shot Size, Lens (`18mm`–`135mm`), Camera Movement, Lighting, Action, Dialogue, Sound/SFX Cue, อัปโหลดภาพเฟรมเอง หรือสลับใช้ Director Concept Board
  - **AI Suggest Shot** (`/api/ai/storyboard`): ให้ AI ช่วยแนะนำมุมกล้อง เลนส์ การเคลื่อนกล้อง แสง และปรับแต่ง AI Video/Image Prompt
- **Animatic Player (พรีวิวลำดับฉากพร้อม SMPTE Timecode)**
  - เล่นพรีวิวสตอรี่บอร์ดเรียงตามความยาวของแต่ละฉาก พร้อมจำลองการเคลื่อนกล้อง (Dolly In/Out, Pan, Crane Up, Handheld), ซับไตเติล/บทพูด, แถบ SFX และตัวนับ SMPTE Timecode แบบเรียลไทม์

---

## เทคโนโลยีที่ใช้ (Tech Stack)

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4 + Cinema Darkroom Design Tokens (`Plus Jakarta Sans`, `Noto Sans Thai`, `JetBrains Mono`)
- **Icons**: Lucide React
- **AI Engine**: Next.js Route Handlers รองรับ **Google Gemini 2.5 Flash** (`GEMINI_API_KEY`) พร้อม Studio Cinematic Engine ในตัวสำหรับใช้งานได้ทันทีโดยไม่ต้องตั้งค่าคีย์
- **Testing**: Vitest

---

## โครงสร้างโปรเจกต์ (Project Structure)

```text
cineflow-ai-studio/
├── public/images/scenes/          # ภาพสตอรี่บอร์ดตัวอย่างความละเอียดสูง
├── src/
│   ├── app/
│   │   ├── api/ai/
│   │   │   ├── script/route.ts    # API สร้างสคริปต์และแตกฉากด้วย AI
│   │   │   └── storyboard/route.ts# API แนะนำมุมกล้องและ Visual Prompt
│   │   ├── globals.css            # Cinema Darkroom design tokens & keyframes
│   │   ├── layout.tsx             # Fonts (TH/EN/Mono) และ SEO metadata
│   │   └── page.tsx               # หน้าหลัก CineFlow AI Studio
│   ├── components/
│   │   ├── StudioHeader.tsx       # แถบด้านบน, สลับโหมด, Export, Play Animatic
│   │   ├── ProjectSidebar.tsx     # จัดการโปรเจกต์และสเปกกล้อง
│   │   ├── StoryboardWorkspace.tsx# กระดานสตอรี่บอร์ดและ Sequence Timeline
│   │   ├── SceneInspector.tsx     # แผงแก้ไขรายละเอียดฉากและ AI DP Assist
│   │   ├── ScriptWorkspace.tsx    # ตัวเขียนสคริปต์และ AI Script Director
│   │   ├── AnimaticPlayer.tsx     # เครื่องเล่นพรีวิว Animatic พร้อม Timecode
│   │   └── NewProjectModal.tsx    # หน้าต่างสร้างโปรเจกต์ใหม่
│   ├── lib/
│   │   ├── types.ts               # TypeScript domain models
│   │   ├── cinemaUtils.ts         # SMPTE timecode, screenplay parser & SVG board
│   │   ├── aiEngine.ts            # Gemini API + Studio Cinematic fallback engine
│   │   ├── seedData.ts            # ข้อมูลโปรเจกต์ตัวอย่าง
│   │   └── storage.ts             # LocalStorage persistence & file exports
│   └── __tests__/
│       └── cinemaUtils.test.ts    # Unit tests
├── .env.example
└── vitest.config.ts
```

---

## เริ่มต้นใช้งาน (Getting Started)

```bash
# 1. ติดตั้งแพ็กเกจ
npm install

# 2. (ไม่บังคับ) ตั้งค่า Gemini API Key เพื่อใช้ Gemini 2.5 Flash จริง
cp .env.example .env.local
# แล้วใส่ GEMINI_API_KEY=your_api_key ใน .env.local

# 3. รันเซิร์ฟเวอร์พัฒนา
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

### คำสั่งทดสอบและบิลด์

```bash
npm test        # รัน unit tests (Vitest)
npm run lint    # ตรวจสอบโค้ดด้วย ESLint
npm run build   # สร้าง production build
```
