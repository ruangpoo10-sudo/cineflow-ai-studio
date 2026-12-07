import {
  AIScriptRequest,
  AIScriptResponse,
  AIStoryboardRequest,
  AIStoryboardResponse,
  CameraMovement,
  LensFocal,
  Scene,
  ShotType,
} from "./types";
import { scenesToScreenplay } from "./cinemaUtils";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.75,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

export async function generateAIScript(req: AIScriptRequest): Promise<AIScriptResponse> {
  const safeCount = Math.max(2, Math.min(8, Number(req.sceneCount) || 4));
  const langLabel = req.language === "th" ? "Thai (with standard English sluglines like INT./EXT.)" : "English";

  const prompt = `You are a veteran film director and screenwriter in CineFlow AI Studio.
Create a ${safeCount}-scene film treatment and storyboard breakdown for the premise: "${req.premise}".
Genre: ${req.genre}. Visual Style: ${req.visualStyle}. Language for titles/action/dialogue: ${langLabel}.

Return valid JSON matching this exact shape:
{
  "title": "Short evocative film title",
  "logline": "One compelling sentence",
  "scenes": [
    {
      "sceneNumber": 1,
      "slugline": "EXT. LOCATION - NIGHT",
      "title": "Short scene title",
      "action": "Visual, filmable 2-sentence action description",
      "dialogue": "CHARACTER\\nLine of dialogue (or empty string if purely visual)",
      "soundCue": "Specific ambient and score cue",
      "visualPrompt": "Detailed English cinematography prompt for image/video generation matching ${req.visualStyle}",
      "shotType": "Establishing | Wide | Medium | Medium Close-Up | Close-Up | Extreme Close-Up | Over-the-Shoulder | POV | Aerial",
      "cameraMovement": "Static | Slow Dolly In | Dolly Out | Tracking Shot | Pan Left | Pan Right | Crane Up | Handheld",
      "lens": "18mm | 24mm | 35mm | 50mm | 85mm | 135mm",
      "lighting": "Concise lighting design note",
      "durationSec": 6,
      "paletteSeed": "amber | slate | crimson | emerald | monochrome",
      "status": "draft"
    }
  ]
}`;

  const geminiResult = await callGeminiJson<Omit<AIScriptResponse, "mode" | "scriptContent">>(prompt);
  if (geminiResult?.scenes?.length) {
    const normalizedScenes = geminiResult.scenes.slice(0, safeCount).map((sc, idx) => ({
      ...sc,
      sceneNumber: idx + 1,
      durationSec: Math.max(3, Math.min(20, Number(sc.durationSec) || 6)),
      status: "draft" as const,
      paletteSeed: (["amber", "slate", "crimson", "emerald", "monochrome"].includes(sc.paletteSeed)
        ? sc.paletteSeed
        : (["amber", "slate", "crimson", "emerald", "monochrome"][idx % 5])) as Scene["paletteSeed"],
    }));

    const scriptContent = scenesToScreenplay({
      title: geminiResult.title || "Untitled CineFlow Project",
      logline: geminiResult.logline || req.premise,
      scenes: normalizedScenes.map((s, idx) => ({ ...s, id: `tmp-${idx}` })),
    });

    return {
      mode: "gemini",
      title: geminiResult.title,
      logline: geminiResult.logline,
      scriptContent,
      scenes: normalizedScenes,
    };
  }

  // Deterministic cinematic fallback engine when GEMINI_API_KEY is not configured
  return buildStudioEngineScript(req, safeCount);
}

function buildStudioEngineScript(req: AIScriptRequest, count: number): AIScriptResponse {
  const premise = req.premise.trim() || (req.language === "th" ? "นักเดินทางในคืนฝนตกกลางมหานคร" : "A lone traveler searching for a lost memory at midnight");
  const isThai = req.language === "th";

  const shortWords = premise.split(/\s+/).slice(0, 4).join(" ");
  const title = isThai ? `โปรเจกต์: ${shortWords}` : `Untitled: ${shortWords}`;

  const beatTemplates: Array<{
    slug: string;
    titleTh: string;
    titleEn: string;
    shot: ShotType;
    move: CameraMovement;
    lens: LensFocal;
    lighting: string;
    palette: Scene["paletteSeed"];
    duration: number;
    actionTh: (p: string) => string;
    actionEn: (p: string) => string;
    dialogueTh: string;
    dialogueEn: string;
    sound: string;
  }> = [
    {
      slug: "EXT. CITY HORIZON - DUSK",
      titleTh: "เปิดฉากบรรยากาศโลกของเรื่อง",
      titleEn: "Opening Atmosphere",
      shot: "Establishing",
      move: "Slow Dolly In",
      lens: "24mm",
      lighting: "Warm tungsten highlights against deep twilight shadows",
      palette: "amber",
      duration: 6,
      actionTh: (p) => `ภาพมุมกว้างเผยบรรยากาศหลักของเรื่อง "${p}" แสงไฟสีอำพันสะท้อนผ่านม่านหมอกยามค่ำ กล้องค่อยๆ เคลื่อนเข้าหาจุดศูนย์กลางของเรื่องราว`,
      actionEn: (p) => `Wide atmospheric establishing frame introducing "${p}". Golden practical lights glimmer through evening haze as the camera slowly pushes toward the central figure.`,
      dialogueTh: `NARRATOR (V.O.)\nทุกเรื่องราวเริ่มต้นในวินาทีที่เราตัดสินใจหันหลังกลับไปมอง`,
      dialogueEn: `NARRATOR (V.O.)\nEvery turning point begins in the quiet second before anyone notices.`,
      sound: "Low ambient wind, distant urban hum, warm analog synth swell",
    },
    {
      slug: "INT. WORKSPACE / CORRIDOR - NIGHT",
      titleTh: "เปิดตัวตัวละครและแรงจูงใจ",
      titleEn: "Character & Inciting Detail",
      shot: "Medium Close-Up",
      move: "Static",
      lens: "50mm",
      lighting: "Soft directional key light with crisp rim separation",
      palette: "slate",
      duration: 7,
      actionTh: (p) => `ตัวละครเอกหยุดมองวัตถุสำคัญที่เชื่อมโยงกับ "${p}" แววตาเต็มไปด้วยความลังเลและความมุ่งมั่น แสงเงาพาดผ่านใบหน้าอย่างมีมิติ`,
      actionEn: (p) => `Our protagonist studies a tactile clue tied to "${p}". Subtle reflections dance across their face as stillness builds tension in the frame.`,
      dialogueTh: `PROTAGONIST\nถ้าไม่ลงมือคืนนี้ เราอาจไม่มีโอกาสครั้งที่สอง`,
      dialogueEn: `PROTAGONIST\nIf we miss this window tonight, we lose the only proof left.`,
      sound: "Quiet clock tick, fabric rustle, restrained cello note",
    },
    {
      slug: "EXT. TRANSIT PASSAGE - NIGHT",
      titleTh: "จุดพลิกผันและการเคลื่อนไหว",
      titleEn: "Momentum & Escalation",
      shot: "Medium",
      move: "Tracking Shot",
      lens: "35mm",
      lighting: "Rhythmic passing streetlamp flares & wet specular reflections",
      palette: "crimson",
      duration: 6,
      actionTh: (p) => `กล้องติดตามการเคลื่อนไหวอย่างกระชับท่ามกลางจังหวะที่เร่งเร้า เรื่องราวของ "${p}" เริ่มคลี่คลายสู่ความท้าทายสำคัญ`,
      actionEn: (p) => `Fluid lateral tracking shot following urgent motion through flickering lights. The stakes behind "${p}" accelerate with every footstep.`,
      dialogueTh: "",
      dialogueEn: "",
      sound: "Echoing footsteps, rhythmic percussion pulse, passing traffic whoosh",
    },
    {
      slug: "INT. HEART OF THE SCENE - NIGHT",
      titleTh: "จุดไคลแมกซ์ทางอารมณ์",
      titleEn: "Emotional Climax",
      shot: "Close-Up",
      move: "Slow Dolly In",
      lens: "85mm",
      lighting: "Sculpted single-source key light with deep cinema contrast",
      palette: "amber",
      duration: 8,
      actionTh: (p) => `กล้องค่อยๆ ดอลลี่เข้าใกล้สีหน้าและรายละเอียดสำคัญที่เปลี่ยนความหมายทั้งหมดของ "${p}" ความเงียบชั่วครู่ทำให้ทุกเฟรมทรงพลัง`,
      actionEn: (p) => `Intimate dolly-in isolating the exact revelation at the core of "${p}". Shallow depth of field melts the background into glowing bokeh.`,
      dialogueTh: `PROTAGONIST\nทั้งหมดที่ผ่านมา... คำตอบอยู่ตรงหน้าเรามาตลอด`,
      dialogueEn: `PROTAGONIST\nAll this time... the answer was right in front of us.`,
      sound: "Sudden drop to breath and room tone, followed by soaring strings",
    },
    {
      slug: "EXT. OPEN OVERLOOK - DAWN",
      titleTh: "บทสรุปและภาพจำสุดท้าย",
      titleEn: "Resonant Final Frame",
      shot: "Wide",
      move: "Crane Up",
      lens: "24mm",
      lighting: "Golden dawn horizon glow with atmospheric mist",
      palette: "emerald",
      duration: 7,
      actionTh: (p) => `กล้องเครนยกตัวขึ้นอย่างนุ่มนวล เผยภาพรวมอันกว้างไกลหลังเหตุการณ์ "${p}" ทิ้งความรู้สึกอิ่มเอมและภาพจำที่งดงามก่อนเฟดดำ`,
      actionEn: (p) => `The camera cranes gently upward as morning light breaks over the aftermath of "${p}", holding a serene lingering composition before cutting to black.`,
      dialogueTh: `NARRATOR (V.O.)\nและนี่คือจุดเริ่มต้นบทใหม่ที่กำลังจะฉายต่อไป`,
      dialogueEn: `NARRATOR (V.O.)\nAnd just like that, the next reel begins.`,
      sound: "Warm resonant piano chord decaying into morning ambience",
    },
  ];

  const scenes: Omit<Scene, "id">[] = Array.from({ length: count }, (_, idx) => {
    const tpl = beatTemplates[idx % beatTemplates.length];
    return {
      sceneNumber: idx + 1,
      slugline: tpl.slug,
      title: isThai ? tpl.titleTh : tpl.titleEn,
      action: isThai ? tpl.actionTh(premise) : tpl.actionEn(premise),
      dialogue: isThai ? tpl.dialogueTh : tpl.dialogueEn,
      soundCue: tpl.sound,
      visualPrompt: `${tpl.shot} shot, ${req.visualStyle} aesthetic, ${tpl.slug.toLowerCase()}, inspired by "${premise}", ${tpl.lens} anamorphic lens, ${tpl.lighting}, cinematic film grain`,
      shotType: tpl.shot,
      cameraMovement: tpl.move,
      lens: tpl.lens,
      lighting: tpl.lighting,
      durationSec: tpl.duration,
      paletteSeed: tpl.palette,
      status: "draft",
    };
  });

  const logline = isThai
    ? `เรื่องราวแนว ${req.genre} ในสไตล์ภาพ ${req.visualStyle} ที่ถ่ายทอด "${premise}" ผ่าน ${count} ฉากสำคัญ`
    : `A ${req.genre} visual narrative in ${req.visualStyle} style exploring "${premise}" across ${count} cinematic beats.`;

  const scriptContent = scenesToScreenplay({
    title,
    logline,
    scenes: scenes.map((s, i) => ({ ...s, id: `gen-${i}` })),
  });

  return {
    mode: "studio-engine",
    title,
    logline,
    scriptContent,
    scenes,
  };
}

export async function enhanceSceneWithAI(req: AIStoryboardRequest): Promise<AIStoryboardResponse> {
  const prompt = `You are a Director of Photography (DP) assisting in CineFlow AI Studio.
Enhance the cinematography and visual prompt for this scene:
- Scene Title: ${req.sceneTitle}
- Slugline: ${req.slugline}
- Action: ${req.action}
- Project Visual Style: ${req.visualStyle}
- Notes Language: ${req.language === "th" ? "Thai" : "English"}

Return valid JSON:
{
  "visualPrompt": "Rich English visual generation prompt with framing, atmosphere, lens texture, and color palette",
  "shotType": "Establishing | Wide | Medium | Medium Close-Up | Close-Up | Extreme Close-Up | Over-the-Shoulder | POV | Aerial",
  "cameraMovement": "Static | Slow Dolly In | Dolly Out | Tracking Shot | Pan Left | Pan Right | Crane Up | Handheld",
  "lens": "18mm | 24mm | 35mm | 50mm | 85mm | 135mm",
  "lighting": "Specific lighting setup",
  "soundCue": "Specific foley/ambient/music note",
  "directorNotes": "Concise directing tip in ${req.language === "th" ? "Thai" : "English"}"
}`;

  const geminiResult = await callGeminiJson<Omit<AIStoryboardResponse, "mode">>(prompt);
  if (geminiResult?.visualPrompt) {
    return {
      mode: "gemini",
      ...geminiResult,
    };
  }

  // Intelligent cinematography rules fallback
  const text = `${req.slugline} ${req.action}`.toLowerCase();
  const isNight = text.includes("night") || text.includes("กลางคืน") || text.includes("dusk");
  const isExterior = text.startsWith("ext") || text.includes("alley") || text.includes("rooftop") || text.includes("street");
  const isIntimate = /\b(close[\s-]?up|eyes?|hands?|tears?|whisper|macro|loupe)\b/i.test(text) || text.includes("สายตา") || text.includes("มือ") || text.includes("ใบหน้า");

  const shotType: ShotType = isIntimate ? "Close-Up" : isExterior ? "Wide" : "Medium Close-Up";
  const lens: LensFocal = isIntimate ? "85mm" : isExterior ? "24mm" : "50mm";
  const cameraMovement: CameraMovement = isIntimate ? "Slow Dolly In" : isExterior ? "Tracking Shot" : "Static";
  const lighting = isNight
    ? "Motivated tungsten practicals with cool slate shadow fill and wet specular highlights"
    : "Soft directional window key light with gentle atmospheric bounce";

  const visualPrompt = `${shotType} shot, ${req.visualStyle}, ${req.slugline.toLowerCase()}, ${req.action.slice(0, 140)}, ${lens} cinema prime lens, ${lighting}, authentic 35mm film grain, rich tonal depth`;

  return {
    mode: "studio-engine",
    visualPrompt,
    shotType,
    cameraMovement,
    lens,
    lighting,
    soundCue: isNight
      ? "Layered nocturnal room tone, subtle low-end atmospheric pad, crisp foley"
      : "Naturalistic stereo ambience, tactile foreground foley, minimal score",
    directorNotes:
      req.language === "th"
        ? `แนะนำใช้เลนส์ ${lens} แบบ ${shotType} คู่กับ ${cameraMovement} เพื่อดึงอารมณ์ของฉากนี้ให้โดดเด่น และคุมแสงแบบ ${isNight ? "Low-key อบอุ่นตัดเงาเข้ม" : "Natural soft key"}`
        : `Pair a ${lens} ${shotType} with ${cameraMovement} to maximize emotional clarity and preserve ${req.visualStyle} tonal contrast.`,
  };
}
