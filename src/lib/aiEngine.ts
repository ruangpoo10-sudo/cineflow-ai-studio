import {
  AIScriptRequest,
  AIScriptResponse,
  AIStoryboardRequest,
  AIStoryboardResponse,
  AspectRatio,
  CameraMovement,
  LensFocal,
  Scene,
  ShotType,
  VisualStyle,
} from "./types";
import { scenesToScreenplay } from "./cinemaUtils";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const TEXT_MODEL_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
];

const IMAGE_MODEL_CHAIN = [
  "gemini-nano-banana-2.1",
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
];

const TTS_MODEL_CHAIN = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
];

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  for (const model of TEXT_MODEL_CHAIN) {
    try {
      const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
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

      if (!response.ok) continue;
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      return JSON.parse(cleaned) as T;
    } catch {
      continue;
    }
  }

  return null;
}

const HF_IMAGE_BASE = "https://router.huggingface.co/hf-inference/models";

const HF_IMAGE_MODEL_CHAIN = [
  "black-forest-labs/FLUX.1-schnell",
  "stabilityai/stable-diffusion-xl-base-1.0",
  "stabilityai/stable-diffusion-3-medium-diffusers",
];

export interface AIImageRequest {
  prompt: string;
  sceneTitle?: string;
  slugline?: string;
  visualStyle: VisualStyle;
  aspectRatio: AspectRatio;
  hfToken?: string;
}

export interface AIImageResponse {
  mode: "huggingface" | "gemini" | "pollinations" | "fallback";
  imageUrl?: string;
  model?: string;
  error?: string;
}

function mapGeminiAspectRatio(ratio: AspectRatio): string {
  switch (ratio) {
    case "2.39:1":
      return "21:9";
    case "16:9":
      return "16:9";
    case "9:16":
      return "9:16";
    case "1:1":
      return "1:1";
  }
}

function mapHfDimensions(ratio: AspectRatio): { width: number; height: number } {
  switch (ratio) {
    case "2.39:1":
      return { width: 1024, height: 448 };
    case "16:9":
      return { width: 1024, height: 576 };
    case "9:16":
      return { width: 576, height: 1024 };
    case "1:1":
      return { width: 768, height: 768 };
  }
}

async function generateWithHuggingFace(
  prompt: string,
  aspectRatio: AspectRatio,
  token: string
): Promise<{ imageUrl?: string; model?: string; status?: number }> {
  const { width, height } = mapHfDimensions(aspectRatio);
  let lastStatus = 0;

  for (const model of HF_IMAGE_MODEL_CHAIN) {
    try {
      const response = await fetch(`${HF_IMAGE_BASE}/${model}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "image/jpeg",
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            width,
            height,
            num_inference_steps: model.includes("schnell") ? 4 : 20,
          },
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!response.ok) {
        lastStatus = response.status;
        continue;
      }

      const contentType = response.headers.get("content-type") || "image/jpeg";
      if (!contentType.startsWith("image/")) {
        continue;
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength > 2000) {
        return {
          imageUrl: `data:${contentType};base64,${buffer.toString("base64")}`,
          model,
        };
      }
    } catch {
      continue;
    }
  }

  return { status: lastStatus };
}

export async function generateSceneImageWithAI(req: AIImageRequest): Promise<AIImageResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const hfToken = req.hfToken?.trim() || process.env.HF_TOKEN?.trim();

  const fullPrompt = [
    "Cinematic film storyboard still frame, ultra detailed, moody professional cinematography, no text, no watermark, no borders.",
    `Visual style: ${req.visualStyle}.`,
    req.slugline ? `Setting: ${req.slugline}.` : "",
    req.sceneTitle ? `Scene focus: ${req.sceneTitle}.` : "",
    req.prompt,
  ]
    .filter(Boolean)
    .join(" ");

  let lastHfStatus = 0;

  // 1. Primary free-credit provider when HF_TOKEN is configured: Hugging Face FLUX.1-schnell
  if (hfToken) {
    const hfResult = await generateWithHuggingFace(fullPrompt, req.aspectRatio, hfToken);
    if (hfResult.imageUrl) {
      return {
        mode: "huggingface",
        model: hfResult.model,
        imageUrl: hfResult.imageUrl,
      };
    }
    lastHfStatus = hfResult.status ?? 0;
  }

  // 2. Google Gemini Nano Banana image models
  const geminiRatio = mapGeminiAspectRatio(req.aspectRatio);
  let lastStatus = 0;

  if (apiKey) {
    for (const model of IMAGE_MODEL_CHAIN) {
      const payloadVariants = [
        {
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: { aspectRatio: geminiRatio },
          },
        },
        {
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE", "TEXT"],
          },
        },
      ];

      for (const payload of payloadVariants) {
        try {
          const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            lastStatus = response.status;
            if (response.status === 400) continue;
            break;
          }

          const data = await response.json();
          const parts = data?.candidates?.[0]?.content?.parts as
            | Array<{ inlineData?: { mimeType?: string; data?: string } }>
            | undefined;

          const imgPart = parts?.find((p) => p.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            const mime = imgPart.inlineData.mimeType || "image/png";
            return {
              mode: "gemini",
              model,
              imageUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
            };
          }
        } catch {
          // try next model
        }
      }
    }
  }

  // 3. Secondary fallback: Pollinations Classic endpoint
  if (apiKey || hfToken) {
    try {
      const shortPrompt = `${req.prompt.slice(0, 260)}, ${req.visualStyle}, cinematic film still, ultra detailed, no text`;
      const dims =
        req.aspectRatio === "9:16"
          ? { w: 576, h: 1024 }
          : req.aspectRatio === "1:1"
            ? { w: 768, h: 768 }
            : { w: 1024, h: 576 };
      const seed = Math.floor(Math.random() * 999999);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        shortPrompt
      )}?width=${dims.w}&height=${dims.h}&seed=${seed}&nologo=true`;

      const res = await fetch(url, { signal: AbortSignal.timeout(18000) });
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.startsWith("image/")) {
        const arr = Buffer.from(await res.arrayBuffer());
        if (arr.byteLength > 5000) {
          return {
            mode: "pollinations",
            model: "pollinations-classic",
            imageUrl: `data:${contentType};base64,${arr.toString("base64")}`,
          };
        }
      }
    } catch {
      // ignore fallback timeout
    }
  }

  const friendlyError =
    !apiKey && !hfToken
      ? "ยังไม่ได้ตั้งค่า HF_TOKEN หรือ GEMINI_API_KEY — กดปุ่ม 🔑 คีย์ภาพฟรี ด้านบนเพื่อใส่คีย์ Hugging Face ได้เลย"
      : lastHfStatus === 401 || lastHfStatus === 403
        ? "คีย์ Hugging Face (HF_TOKEN) ไม่ถูกต้อง หรือยังไม่ได้เปิดสิทธิ์ Make calls to Inference Providers"
        : lastHfStatus === 402
          ? "เครดิตฟรีรายเดือนของ Hugging Face เดือนนี้หมดแล้ว"
          : lastStatus === 429
            ? "โควตาสร้างภาพของ Gemini Free Tier เต็ม — แนะนำกดปุ่ม 🔑 คีย์ภาพฟรี ด้านบนเพื่อใส่ Hugging Face Token (ฟรี ไม่ต้องผูกบัตร)"
            : `สร้างภาพ AI ไม่สำเร็จชั่วคราว (รหัส ${lastHfStatus || lastStatus || "timeout"}) ลองกดใหม่อีกครั้ง`;

  return {
    mode: "fallback",
    error: friendlyError,
  };
}

export interface AIVoiceoverResponse {
  audioBase64?: string;
  mimeType?: string;
  model?: string;
  error?: string;
}

export async function generateVoiceoverWithAI(text: string): Promise<AIVoiceoverResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY" };
  }

  for (const model of TTS_MODEL_CHAIN) {
    try {
      const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Read the following narration naturally and cinematically:\n${text}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: "Kore",
                },
              },
            },
          },
        }),
      });

      if (!response.ok) continue;
      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts as
        | Array<{ inlineData?: { mimeType?: string; data?: string } }>
        | undefined;
      const audioPart = parts?.find((p) => p.inlineData?.data);
      if (audioPart?.inlineData?.data) {
        return {
          audioBase64: audioPart.inlineData.data,
          mimeType: audioPart.inlineData.mimeType || "audio/L16;rate=24000",
          model,
        };
      }
    } catch {
      continue;
    }
  }

  return { error: "โมเดลเสียงพากย์ AI ยังไม่พร้อมใช้งานสำหรับคีย์นี้" };
}

export async function generateAIScript(req: AIScriptRequest): Promise<AIScriptResponse> {
  const safeCount = Math.max(2, Math.min(8, Number(req.sceneCount) || 4));
  const langLabel =
    req.language === "th"
      ? "Thai (with standard English sluglines like INT./EXT. and English visualPrompt for image AI)"
      : "English";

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
        : ["amber", "slate", "crimson", "emerald", "monochrome"][idx % 5]) as Scene["paletteSeed"],
    }));

    const scriptContent = scenesToScreenplay({
      title: geminiResult.title || "โปรเจกต์ใหม่",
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

  return buildStudioEngineScript(req, safeCount);
}

function buildStudioEngineScript(req: AIScriptRequest, count: number): AIScriptResponse {
  const premise =
    req.premise.trim() ||
    (req.language === "th"
      ? "นักเดินทางในคืนฝนตกกลางมหานคร"
      : "A lone traveler searching for a lost memory at midnight");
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
      lighting: "แสงไฟสีอำพันอบอุ่นตัดเงายามพลบค่ำ",
      palette: "amber",
      duration: 6,
      actionTh: (p) =>
        `ภาพมุมกว้างเผยบรรยากาศหลักของเรื่อง "${p}" แสงไฟสีอำพันสะท้อนผ่านม่านหมอกยามค่ำ กล้องค่อยๆ เคลื่อนเข้าหาจุดศูนย์กลางของเรื่องราว`,
      actionEn: (p) =>
        `Wide atmospheric establishing frame introducing "${p}". Golden practical lights glimmer through evening haze as the camera slowly pushes toward the central figure.`,
      dialogueTh: `ผู้บรรยาย\nทุกเรื่องราวเริ่มต้นในวินาทีที่เราตัดสินใจหันหลังกลับไปมอง`,
      dialogueEn: `NARRATOR (V.O.)\nEvery turning point begins in the quiet second before anyone notices.`,
      sound: "เสียงลมยามค่ำ เสียงเมืองไกลๆ และซินธ์อุ่นๆ เบาๆ",
    },
    {
      slug: "INT. WORKSPACE / CORRIDOR - NIGHT",
      titleTh: "เปิดตัวตัวละครและแรงจูงใจ",
      titleEn: "Character & Inciting Detail",
      shot: "Medium Close-Up",
      move: "Static",
      lens: "50mm",
      lighting: "แสงหลักด้านข้างนุ่มนวลพร้อมแสงริมไลต์คมชัด",
      palette: "slate",
      duration: 7,
      actionTh: (p) =>
        `ตัวละครเอกหยุดมองวัตถุสำคัญที่เชื่อมโยงกับ "${p}" แววตาเต็มไปด้วยความลังเลและความมุ่งมั่น แสงเงาพาดผ่านใบหน้าอย่างมีมิติ`,
      actionEn: (p) =>
        `Our protagonist studies a tactile clue tied to "${p}". Subtle reflections dance across their face as stillness builds tension in the frame.`,
      dialogueTh: `ตัวเอก\nถ้าไม่ลงมือคืนนี้ เราอาจไม่มีโอกาสครั้งที่สอง`,
      dialogueEn: `PROTAGONIST\nIf we miss this window tonight, we lose the only proof left.`,
      sound: "เสียงนาฬิกาเดินเบาๆ และเชลโล่โน้ตต่ำ",
    },
    {
      slug: "EXT. TRANSIT PASSAGE - NIGHT",
      titleTh: "จุดพลิกผันและการเคลื่อนไหว",
      titleEn: "Momentum & Escalation",
      shot: "Medium",
      move: "Tracking Shot",
      lens: "35mm",
      lighting: "แสงไฟถนนพาดผ่านเป็นจังหวะและเงาสะท้อนบนพื้นเปียก",
      palette: "crimson",
      duration: 6,
      actionTh: (p) =>
        `กล้องติดตามการเคลื่อนไหวอย่างกระชับท่ามกลางจังหวะที่เร่งเร้า เรื่องราวของ "${p}" เริ่มคลี่คลายสู่ความท้าทายสำคัญ`,
      actionEn: (p) =>
        `Fluid lateral tracking shot following urgent motion through flickering lights. The stakes behind "${p}" accelerate with every footstep.`,
      dialogueTh: "",
      dialogueEn: "",
      sound: "เสียงฝีเท้า จังหวะกลองเบาๆ และเสียงรถวิ่งผ่าน",
    },
    {
      slug: "INT. HEART OF THE SCENE - NIGHT",
      titleTh: "จุดไคลแมกซ์ทางอารมณ์",
      titleEn: "Emotional Climax",
      shot: "Close-Up",
      move: "Slow Dolly In",
      lens: "85mm",
      lighting: "แสงส่องเน้นจุดเดียวตัดฉากหลังมืดแบบภาพยนตร์",
      palette: "amber",
      duration: 8,
      actionTh: (p) =>
        `กล้องค่อยๆ ซูมเข้าใกล้สีหน้าและรายละเอียดสำคัญที่เปลี่ยนความหมายทั้งหมดของ "${p}" ความเงียบชั่วครู่ทำให้ทุกเฟรมทรงพลัง`,
      actionEn: (p) =>
        `Intimate dolly-in isolating the exact revelation at the core of "${p}". Shallow depth of field melts the background into glowing bokeh.`,
      dialogueTh: `ตัวเอก\nทั้งหมดที่ผ่านมา... คำตอบอยู่ตรงหน้าเรามาตลอด`,
      dialogueEn: `PROTAGONIST\nAll this time... the answer was right in front of us.`,
      sound: "เงียบชั่วขณะ ตามด้วยเสียงเครื่องสายที่ค่อยๆ ดังขึ้น",
    },
    {
      slug: "EXT. OPEN OVERLOOK - DAWN",
      titleTh: "บทสรุปและภาพจำสุดท้าย",
      titleEn: "Resonant Final Frame",
      shot: "Wide",
      move: "Crane Up",
      lens: "24mm",
      lighting: "แสงสีทองยามรุ่งสางพร้อมหมอกบางๆ",
      palette: "emerald",
      duration: 7,
      actionTh: (p) =>
        `กล้องเครนยกตัวขึ้นอย่างนุ่มนวล เผยภาพรวมอันกว้างไกลหลังเหตุการณ์ "${p}" ทิ้งความรู้สึกอิ่มเอมและภาพจำที่งดงามก่อนจบเรื่อง`,
      actionEn: (p) =>
        `The camera cranes gently upward as morning light breaks over the aftermath of "${p}", holding a serene lingering composition before cutting to black.`,
      dialogueTh: `ผู้บรรยาย\nและนี่คือจุดเริ่มต้นบทใหม่ที่กำลังจะฉายต่อไป`,
      dialogueEn: `NARRATOR (V.O.)\nAnd just like that, the next reel begins.`,
      sound: "คอร์ดเปียโนอุ่นๆ ค่อยๆ จางหายไปกับเสียงยามเช้า",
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
      visualPrompt: `${tpl.shot} shot, ${req.visualStyle} aesthetic, ${tpl.slug.toLowerCase()}, inspired by "${premise}", ${tpl.lens} anamorphic lens, atmospheric cinematic lighting, 35mm film grain`,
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
    ? `เรื่องราวแนว ${req.genre} ที่ถ่ายทอด "${premise}" ผ่าน ${count} ฉากสำคัญ`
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
  "lighting": "Specific lighting setup in ${req.language === "th" ? "Thai" : "English"}",
  "soundCue": "Specific foley/ambient/music note in ${req.language === "th" ? "Thai" : "English"}",
  "directorNotes": "Concise directing tip in ${req.language === "th" ? "Thai" : "English"}"
}`;

  const geminiResult = await callGeminiJson<Omit<AIStoryboardResponse, "mode">>(prompt);
  if (geminiResult?.visualPrompt) {
    return {
      mode: "gemini",
      ...geminiResult,
    };
  }

  const text = `${req.slugline} ${req.action}`.toLowerCase();
  const isNight = text.includes("night") || text.includes("กลางคืน") || text.includes("dusk");
  const isExterior =
    text.startsWith("ext") ||
    text.includes("alley") ||
    text.includes("rooftop") ||
    text.includes("street") ||
    text.includes("ถนน") ||
    text.includes("ดาดฟ้า");
  const isIntimate =
    /\b(close[\s-]?up|eyes?|hands?|tears?|whisper|macro|loupe)\b/i.test(text) ||
    text.includes("สายตา") ||
    text.includes("มือ") ||
    text.includes("ใบหน้า");

  const shotType: ShotType = isIntimate ? "Close-Up" : isExterior ? "Wide" : "Medium Close-Up";
  const lens: LensFocal = isIntimate ? "85mm" : isExterior ? "24mm" : "50mm";
  const cameraMovement: CameraMovement = isIntimate
    ? "Slow Dolly In"
    : isExterior
      ? "Tracking Shot"
      : "Static";
  const lighting = isNight
    ? "แสงไฟสีส้มอุ่นตัดเงาเข้ม พร้อมเงาสะท้อนบนพื้นผิว"
    : "แสงธรรมชาตินุ่มนวลจากด้านข้างพร้อมมิติเงาละมุน";

  const visualPrompt = `${shotType} shot, ${req.visualStyle}, ${req.slugline.toLowerCase()}, ${req.action.slice(0, 140)}, ${lens} cinema prime lens, moody atmospheric lighting, authentic 35mm film grain, rich tonal depth`;

  return {
    mode: "studio-engine",
    visualPrompt,
    shotType,
    cameraMovement,
    lens,
    lighting,
    soundCue: isNight
      ? "เสียงบรรยากาศยามค่ำคืน ซินธ์โทนต่ำเบาๆ และเสียงโฟลีย์คมชัด"
      : "เสียงบรรยากาศธรรมชาติ เสียงประกอบฉาก และดนตรีคลอเบาๆ",
    directorNotes:
      req.language === "th"
        ? `แนะนำใช้เลนส์ ${lens} แบบ ${shotType} คู่กับ ${cameraMovement} เพื่อดึงอารมณ์ของฉากนี้ให้โดดเด่น`
        : `Pair a ${lens} ${shotType} with ${cameraMovement} to maximize emotional clarity and preserve ${req.visualStyle} tonal contrast.`,
  };
}
