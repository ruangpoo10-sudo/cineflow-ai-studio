import { describe, expect, it } from "vitest";
import {
  formatDurationShort,
  formatTimecode,
  generateConceptBoardDataUri,
  getSceneStartTimes,
  getTimedSubtitleChunk,
  getTotalDuration,
  parseScreenplayToScenes,
  scenesToScreenplay,
} from "@/lib/cinemaUtils";
import { INITIAL_PROJECTS } from "@/lib/seedData";
import {
  enhanceSceneWithAI,
  generateAIScript,
  generateSceneImageWithAI,
} from "@/lib/aiEngine";
import { getVideoDimensions } from "@/lib/videoRenderer";
import { extractSpokenLine, isRiffWavBytes, pcm16ToWavBuffer } from "@/lib/audioEngine";
import {
  getVoicePresetConfig,
  VOICE_EMOTION_CHIPS,
  VOICE_PRESET_OPTIONS,
} from "@/lib/thaiLabels";

describe("cinemaUtils", () => {
  it("formats SMPTE timecode accurately across frame rates", () => {
    expect(formatTimecode(0, 24)).toBe("00:00:00:00");
    expect(formatTimecode(65.5, 24)).toBe("00:01:05:12");
    expect(formatTimecode(3661.2, 30)).toBe("01:01:01:06");
  });

  it("formats short durations and calculates cumulative scene start times", () => {
    const scenes = INITIAL_PROJECTS[0].scenes;
    expect(getTotalDuration(scenes)).toBe(35);
    expect(formatDurationShort(35)).toBe("35s");
    expect(formatDurationShort(78)).toBe("1m 18s");
    expect(getSceneStartTimes(scenes)).toEqual([0, 7, 15, 20, 26]);
  });

  it("round-trips scenes to screenplay and parses back accurately", () => {
    const project = INITIAL_PROJECTS[0];
    const script = scenesToScreenplay(project);
    const parsed = parseScreenplayToScenes(script, []);

    expect(parsed).toHaveLength(project.scenes.length);
    expect(parsed[0].slugline).toBe("EXT. YAOWARAT ALLEYWAY - NIGHT");
    expect(parsed[0].shotType).toBe("Establishing");
    expect(parsed[0].lens).toBe("24mm");
    expect(parsed[0].durationSec).toBe(7);
  });

  it("generates valid SVG data URI for director concept boards", () => {
    const uri = generateConceptBoardDataUri(INITIAL_PROJECTS[0].scenes[2]);
    expect(uri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(uri)).toContain('data-scene="3"');
  });
});

describe("aiEngine fallback", () => {
  it("generates structured multi-scene script and storyboard via Studio Engine", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await generateAIScript({
        premise: "นักดนตรีแจ๊สค้นพบเทปเพลงเก่าในคืนฝนตก",
        genre: "Neo-Noir Drama",
        visualStyle: "Neo-Noir Tungsten",
        sceneCount: 4,
        language: "th",
      });

      expect(res.mode).toBe("studio-engine");
      expect(res.scenes).toHaveLength(4);
      expect(res.scriptContent).toContain("SCENE 01");
      expect(res.scenes[0].visualPrompt.length).toBeGreaterThan(20);
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("enhances scene cinematography with shot, lens, and lighting suggestions", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await enhanceSceneWithAI({
        sceneTitle: "Rooftop Confrontation",
        slugline: "EXT. ROOFTOP - NIGHT",
        action: "Two silhouettes face each other under flickering amber lights.",
        visualStyle: "Neo-Noir Tungsten",
        language: "en",
      });

      expect(res.mode).toBe("studio-engine");
      expect(res.visualPrompt).toContain("Neo-Noir Tungsten");
      expect(res.lens).toBe("24mm");
      expect(res.shotType).toBe("Wide");
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("returns friendly Thai error when generating AI image without GEMINI_API_KEY", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await generateSceneImageWithAI({
        prompt: "Rainy neon street",
        visualStyle: "Neo-Noir Tungsten",
        aspectRatio: "16:9",
      });
      expect(res.mode).toBe("fallback");
      expect(res.error).toContain("GEMINI_API_KEY");
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});

describe("videoRenderer", () => {
  it("computes accurate video canvas dimensions for each aspect ratio and quality", () => {
    expect(getVideoDimensions("16:9", "720p")).toEqual({ width: 1280, height: 720 });
    expect(getVideoDimensions("9:16", "1080p")).toEqual({ width: 1080, height: 1920 });
    expect(getVideoDimensions("2.39:1", "720p")).toEqual({ width: 1280, height: 536 });
    expect(getVideoDimensions("1:1", "1080p")).toEqual({ width: 1080, height: 1080 });
  });
});

describe("audioEngine", () => {
  it("strips screenplay character headers and stage directions for voiceover", () => {
    expect(extractSpokenLine("MEI\n(พึมพำกับตัวเอง)\nเฟรมที่ 412 หายไปไหนกันนะ")).toBe(
      "เฟรมที่ 412 หายไปไหนกันนะ"
    );
    expect(extractSpokenLine("ผู้บรรยาย\nทุกเรื่องราวเริ่มต้นคืนนี้")).toBe(
      "ทุกเรื่องราวเริ่มต้นคืนนี้"
    );
  });

  it("wraps raw PCM16 bytes into a valid RIFF WAVE header buffer", () => {
    const pcm = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const wav = pcm16ToWavBuffer(pcm, 24000);
    expect(wav.byteLength).toBe(44 + 8);
    const header = String.fromCharCode(...new Uint8Array(wav, 0, 4));
    expect(header).toBe("RIFF");
  });

  it("splits long narration into timed subtitle chunks cleanly", () => {
    const longThai =
      "คืนนั้นฝนตกหนักมากจนแทบมองไม่เห็นทางข้างหน้า แต่ทันใดนั้นเขากลับเห็นเงาคนยืนโบกรถอยู่ริมถนนเปลี่ยว แล้วเสียงเคาะกระจกก็ดังขึ้นเบาๆ จากด้านหลังรถ";
    const first = getTimedSubtitleChunk(longThai, 0.1);
    const last = getTimedSubtitleChunk(longThai, 0.9);
    expect(first.length).toBeGreaterThan(10);
    expect(last.length).toBeGreaterThan(10);
    expect(first).not.toBe(last);
  });

  it("supports 9-scene 90-second (~1.30 min) script breakdown", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await generateAIScript({
        premise: "เรื่องเล่าผี ข้อห้ามตอนขับรถกลางคืน",
        genre: "Horror / Ghost Story",
        visualStyle: "Neo-Noir Tungsten",
        sceneCount: 9,
        targetDurationSec: 90,
        language: "th",
      });
      expect(res.scenes).toHaveLength(9);
      const total = res.scenes.reduce((s, sc) => s + sc.durationSec, 0);
      expect(total).toBe(90);
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("returns valid natural Thai voiceover presets for all 4 personas", () => {
    expect(VOICE_PRESET_OPTIONS).toHaveLength(4);
    for (const preset of VOICE_PRESET_OPTIONS) {
      const cfg = getVoicePresetConfig(preset.id);
      expect(cfg.id).toBe(preset.id);
      expect(cfg.geminiVoice.length).toBeGreaterThan(2);
      expect(cfg.stylePrompt.length).toBeGreaterThan(20);
    }
    expect(getVoicePresetConfig(undefined).id).toBe("horror-deep");
  });

  it("detects RIFF WAV headers vs raw PCM bytes and provides emotion voice chips", () => {
    const rawPcm = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(isRiffWavBytes(rawPcm)).toBe(false);
    const wrappedWav = new Uint8Array(pcm16ToWavBuffer(rawPcm, 24000));
    expect(isRiffWavBytes(wrappedWav)).toBe(true);
    expect(VOICE_EMOTION_CHIPS.length).toBeGreaterThanOrEqual(6);
    for (const chip of VOICE_EMOTION_CHIPS) {
      expect(chip.label.length).toBeGreaterThan(2);
      expect(chip.prompt.length).toBeGreaterThan(10);
    }
  });
});
