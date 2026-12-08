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
  VoicePresetId,
} from "./types";
import { scenesToScreenplay } from "./cinemaUtils";
import { getVoicePresetConfig } from "./thaiLabels";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const TEXT_MODEL_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const IMAGE_MODEL_CHAIN = [
  "gemini-nano-banana-2.1",
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
];

const TTS_MODEL_CHAIN = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-2.5-flash-tts",
  "gemini-2.5-flash-preview-tts",
];

const HF_IMAGE_BASE = "https://router.huggingface.co/hf-inference/models";

const HF_IMAGE_MODEL_CHAIN = [
  "black-forest-labs/FLUX.1-schnell",
  "stabilityai/stable-diffusion-xl-base-1.0",
  "stabilityai/stable-diffusion-3-medium-diffusers",
];

function extractJsonObject<T>(rawText: string): T | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function discoverGeminiTextModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(GEMINI_API_BASE, {
      method: "GET",
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidates = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => (m.name || "").replace(/^models\//, ""))
      .filter(
        (name) =>
          name.startsWith("gemini-") &&
          !name.includes("image") &&
          !name.includes("tts") &&
          !name.includes("embedding") &&
          !name.includes("live") &&
          !name.includes("audio")
      );
    // Prefer flash models first
    candidates.sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      return aFlash - bFlash;
    });
    return candidates.slice(0, 5);
  } catch {
    return [];
  }
}

interface GeminiCallOutcome<T> {
  data: T | null;
  model?: string;
  error?: string;
  status?: number;
}

async function callGeminiJson<T>(
  prompt: string,
  overrideApiKey?: string
): Promise<GeminiCallOutcome<T>> {
  const apiKey = overrideApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      data: null,
      error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ (ตรวจสอบ Vercel Environment Variables หรือกดปุ่มคีย์ด้านบน)",
    };
  }

  let lastStatus = 0;
  let lastMessage = "";

  const tryModels = async (models: string[]): Promise<GeminiCallOutcome<T> | null> => {
    for (const model of models) {
      // Do NOT pass deprecated `temperature` (removed on Gemini 3.5+ models).
      // Try JSON responseMimeType first, then plain prompt if rejected with 400.
      const payloads = [
        {
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        },
        {
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        },
      ];

      for (const body of payloads) {
        try {
          const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(45000),
          });

          if (!response.ok) {
            lastStatus = response.status;
            try {
              const errJson = (await response.json()) as {
                error?: { message?: string; status?: string };
              };
              lastMessage =
                errJson?.error?.message || errJson?.error?.status || `HTTP ${response.status}`;
            } catch {
              lastMessage = `HTTP ${response.status}`;
            }

            // Auth error (401/403) won't succeed on other payloads for same model
            if (response.status === 401 || response.status === 403) {
              return {
                data: null,
                status: response.status,
                error: `Gemini ปฏิเสธคีย์ API (${response.status}): ${lastMessage}`,
              };
            }
            if (response.status === 400) continue; // try payload without responseMimeType
            break; // try next model on 404/429/500
          }

          const data = await response.json();
          const parts = data?.candidates?.[0]?.content?.parts as
            | Array<{ text?: string }>
            | undefined;
          const rawText = parts?.map((p) => p.text || "").join("\n").trim();
          if (!rawText) continue;

          const parsed = extractJsonObject<T>(rawText);
          if (parsed) {
            return { data: parsed, model };
          }
          lastMessage = "AI ตอบกลับไม่ตรงรูปแบบ JSON";
        } catch (err) {
          lastMessage = err instanceof Error ? err.message : "เชื่อมต่อ Gemini ไม่สำเร็จ";
        }
      }
    }
    return null;
  };

  // Pass 1: Try known fast Gemini models
  const firstPass = await tryModels(TEXT_MODEL_CHAIN);
  if (firstPass) return firstPass;

  // Pass 2: Dynamically discover models enabled on this exact API key
  const discovered = await discoverGeminiTextModels(apiKey);
  const unseen = discovered.filter((m) => !TEXT_MODEL_CHAIN.includes(m));
  if (unseen.length > 0) {
    const secondPass = await tryModels(unseen);
    if (secondPass) return secondPass;
  }

  return {
    data: null,
    status: lastStatus,
    error: lastStatus
      ? `เรียก Gemini ไม่สำเร็จ (${lastStatus}): ${lastMessage}`
      : `เรียก Gemini ไม่สำเร็จ: ${lastMessage || "ไม่ตอบสนอง"}`,
  };
}

export async function testAIConnection(options?: {
  geminiKey?: string;
  hfToken?: string;
}): Promise<{
  hasEnvGeminiKey: boolean;
  hasEnvHfToken: boolean;
  geminiOk: boolean;
  geminiModel?: string;
  geminiError?: string;
  ttsModels?: string[];
}> {
  const hasEnvGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasEnvHfToken = Boolean(process.env.HF_TOKEN?.trim());
  const effectiveKey = options?.geminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

  const [testResult, ttsModels] = await Promise.all([
    callGeminiJson<{ ok: boolean }>(
      'Respond with strictly this JSON: {"ok": true}',
      options?.geminiKey
    ),
    effectiveKey ? discoverGeminiTtsModels(effectiveKey) : Promise.resolve([]),
  ]);

  return {
    hasEnvGeminiKey,
    hasEnvHfToken,
    geminiOk: Boolean(testResult.data?.ok),
    geminiModel: testResult.model,
    geminiError: testResult.data?.ok ? undefined : testResult.error,
    ttsModels,
  };
}

export interface AIImageRequest {
  prompt: string;
  sceneTitle?: string;
  slugline?: string;
  visualStyle: VisualStyle;
  aspectRatio: AspectRatio;
  hfToken?: string;
  geminiKey?: string;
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
  const apiKey = req.geminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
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

  const geminiRatio = mapGeminiAspectRatio(req.aspectRatio);
  let lastStatus = 0;

  if (apiKey) {
    for (const model of IMAGE_MODEL_CHAIN) {
      const payloadVariants = [
        {
          contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: { aspectRatio: geminiRatio },
          },
        },
        {
          contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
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
            signal: AbortSignal.timeout(35000),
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
      ? "ยังไม่ได้ตั้งค่า HF_TOKEN หรือ GEMINI_API_KEY — กดปุ่ม 🔑 ด้านบนเพื่อตั้งค่าคีย์"
      : lastHfStatus === 401 || lastHfStatus === 403
        ? "คีย์ Hugging Face (HF_TOKEN) ไม่ถูกต้อง หรือยังไม่ได้เปิดสิทธิ์ Make calls to Inference Providers"
        : lastHfStatus === 402
          ? "บัญชี Hugging Face ฟรีไม่มีเครดิต Inference (ต้องเติมเครดิตหรือเปิด Billing ใน Google AI Studio)"
          : lastStatus === 429
            ? "โควตาสร้างภาพ Gemini Free Tier เต็ม (limit 0) — ต้องเปิด Billing บน Google AI Studio หรืออัปโหลดรูปจากแอป Gemini Pro ของคุณเองครับ"
            : `สร้างภาพ AI ไม่สำเร็จชั่วคราว (รหัส ${lastHfStatus || lastStatus || "timeout"})`;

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

async function discoverGeminiTtsModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(GEMINI_API_BASE, {
      method: "GET",
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    return (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => (m.name || "").replace(/^models\//, ""))
      .filter((name) => name.includes("tts"));
  } catch {
    return [];
  }
}

export async function generateVoiceoverWithAI(
  text: string,
  options?: {
    voicePreset?: VoicePresetId;
    voicePrompt?: string;
    overrideApiKey?: string;
  }
): Promise<AIVoiceoverResponse> {
  const apiKey = options?.overrideApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY" };
  }

  const cleanText = text.trim();
  const preset = getVoicePresetConfig(options?.voicePreset);
  const customStyle = options?.voicePrompt?.trim();
  const finalStyle = customStyle
    ? `${customStyle} (${preset.stylePrompt})`
    : preset.stylePrompt;

  const hasThai = /[\u0E00-\u0E7F]/.test(cleanText);
  const languageCode = hasThai ? "th-TH" : "en-US";

  let lastStatus = 0;
  let lastMessage = "";

  const tryModels = async (models: string[]): Promise<AIVoiceoverResponse | null> => {
    for (const model of models) {
      const isGemini38 = model.includes("3.8");

      const payloads: Record<string, unknown>[] = isGemini38
        ? [
            // Official Gemini 3.8 TTS schema: verbatim transcript in text, emotion/delivery in speechMetadata.style
            {
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: cleanText,
                      speechMetadata: {
                        style: finalStyle,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  languageCode,
                  voiceConfig: {
                    voice: preset.geminiVoice,
                  },
                },
              },
            },
            // Alternate Gemini 3.8 REST shape using prebuiltVoiceConfig + speechMetadata
            {
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: cleanText,
                      speechMetadata: {
                        style: finalStyle,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: preset.geminiVoice,
                    },
                  },
                },
              },
            },
            // Clean fallback without speechMetadata if an endpoint rejects the metadata field
            {
              contents: [{ role: "user", parts: [{ text: cleanText }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    voice: preset.geminiVoice,
                  },
                },
              },
            },
          ]
        : [
            // Gemini 2.5 / 3.1 TTS structured director prompt (prevents reading instructions aloud)
            {
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `### DIRECTOR'S NOTES\nStyle: ${finalStyle}\nLanguage: ${languageCode}\n\n#### TRANSCRIPT\n${cleanText}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: preset.geminiVoice,
                    },
                  },
                },
              },
            },
            {
              contents: [{ role: "user", parts: [{ text: cleanText }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: preset.geminiVoice,
                    },
                  },
                },
              },
            },
          ];

      for (const body of payloads) {
        try {
          const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(25000),
          });

          if (!response.ok) {
            lastStatus = response.status;
            try {
              const errJson = (await response.json()) as {
                error?: { message?: string; status?: string };
              };
              lastMessage =
                errJson?.error?.message || errJson?.error?.status || `HTTP ${response.status}`;
            } catch {
              lastMessage = `HTTP ${response.status}`;
            }
            if (response.status === 400) continue;
            break;
          }

          const data = await response.json();
          const parts = data?.candidates?.[0]?.content?.parts as
            | Array<{ inlineData?: { mimeType?: string; data?: string } }>
            | undefined;
          const audioPart = parts?.find((p) => p.inlineData?.data);
          if (audioPart?.inlineData?.data) {
            return {
              audioBase64: audioPart.inlineData.data,
              mimeType: audioPart.inlineData.mimeType || (isGemini38 ? "audio/wav" : "audio/L16;rate=24000"),
              model,
            };
          }
        } catch (err) {
          lastMessage = err instanceof Error ? err.message : "timeout";
          continue;
        }
      }
    }
    return null;
  };

  const firstPass = await tryModels(TTS_MODEL_CHAIN);
  if (firstPass) return firstPass;

  const discovered = await discoverGeminiTtsModels(apiKey);
  const unseen = discovered.filter((m) => !TTS_MODEL_CHAIN.includes(m));
  if (unseen.length > 0) {
    const secondPass = await tryModels(unseen);
    if (secondPass) return secondPass;
  }

  return {
    error:
      lastStatus === 429
        ? `โควตาเสียงพากย์ Gemini TTS เต็มชั่วคราว (429)${lastMessage ? `: ${lastMessage}` : ""}`
        : lastStatus
          ? `เรียก Gemini TTS ไม่สำเร็จ (${lastStatus}): ${lastMessage}`
          : `โมเดลเสียงพากย์ Gemini TTS ไม่ตอบสนอง (${lastMessage || "ไม่พบโมเดล TTS ในคีย์นี้"})`,
  };
}

export async function generateAIScript(
  req: AIScriptRequest,
  overrideGeminiKey?: string
): Promise<AIScriptResponse & { model?: string; aiError?: string }> {
  const safeCount = Math.max(3, Math.min(12, Number(req.sceneCount) || 9));
  const targetSec = Math.max(
    safeCount * 5,
    Math.min(180, Number(req.targetDurationSec) || safeCount * 10)
  );
  const avgSec = Math.round(targetSec / safeCount);
  const isThai = req.language === "th";

  const prompt = isThai
    ? `คุณคือนักเขียนบทและผู้กำกับคลิปเล่าเรื่องมืออาชีพ (สไตล์หนังสั้น / คลิปเล่าเรื่อง YouTube & TikTok คุณภาพสูง)
จงเขียนบทภาพยนตร์และสตอรี่บอร์ดจำนวน ${safeCount} ฉาก ความยาวรวมประมาณ ${targetSec} วินาที (เฉลี่ยฉากละ ~${avgSec} วินาที) จากไอเดีย: "${req.premise}"
แนวเรื่อง: ${req.genre} | สไตล์ภาพ: ${req.visualStyle}

กติกาสำคัญเพื่อให้เนื้อเรื่อง "สนุก ลื่นไหล เข้าใจง่าย ไม่งง และต่อเนื่องกันทั้งเรื่อง":
1. วางโครงเรื่องต่อเนื่อง 5 ช่วงชัดเจนตลอด ${safeCount} ฉาก:
   - ช่วงที่ 1 (ฉากเปิด): เปิดปมหรือคำเตือนที่ดึงดูดความสนใจทันที ตั้งคำถามชวนติดตาม
   - ช่วงที่ 2 (ปูเรื่อง): แนะนำตัวละครหลัก (ตั้งชื่อตัวละครชัดเจนและใช้ชื่อเดิมตลอดเรื่อง) สถานที่ เวลา และเหตุผลว่าทำไมเขาถึงมาอยู่ที่นี่
   - ช่วงที่ 3 (เหตุการณ์ไต่ระดับ): เล่าเหตุการณ์แปลกหรือปัญหาที่เกิดขึ้นทีละขั้นอย่างมีเหตุมีผล ทุกฉากต้องเชื่อมต่อจากฉากก่อนหน้าเหมือนดูหนังเรื่องเดียวกัน (ห้ามตัดข้ามไปมาจนคนดูงง)
   - ช่วงที่ 4 (จุดพีค / หักมุม): จุดที่ตึงเครียดหรือพีคที่สุดของเรื่อง เฉลยความจริงหรือเหตุการณ์ชวนลุ้นอย่างชัดเจน
   - ช่วงที่ 5 (บทสรุป): ปิดเรื่องให้เคลียร์ปมทั้งหมด ทิ้งข้อคิดหรือความรู้สึกขนลุก/ประทับใจไว้ในฉากสุดท้าย
2. ช่อง "dialogue" ให้เขียนเป็น **บทพากย์เล่าเรื่องภาษาไทยที่พูดเป็นธรรมชาติ เหมือนนักเล่าเรื่องมืออาชีพกำลังเล่าให้คนดูฟังต่อเนื่องกันจากฉาก 1 ถึงฉาก ${safeCount}** ความยาวฉากละประมาณ 2-3 ประโยค (อ่านออกเสียงได้ประมาณ ${avgSec} วินาทีพอดี) ไม่ต้องใส่ชื่อตัวละครนำหน้าถ้าเป็นผู้บรรยายเล่าเรื่อง
3. ช่อง "voicePrompt" ให้เขียนเป็น **พรอมต์กำกับอารมณ์เสียงพากย์เฉพาะฉากนี้** (ภาษาไทยสั้นกระชับ 1 ประโยค) บอกอารมณ์ น้ำเสียง จังหวะ และวิธีเน้นคำของฉากนั้นให้ต่างกันตามกราฟอารมณ์ของเรื่อง เช่น "กระซิบช้าๆ เสียงต่ำลึกลับ เว้นวรรคชวนสงสัย" หรือ "เสียงสั่นเครือ ตกใจสุดขีด เร่งจังหวะแล้วหยุดนิ่งก่อนเฉลย"
4. ช่อง "durationSec" ของทุกฉากรวมกันต้องได้ประมาณ ${targetSec} วินาที (ฉากละ ${Math.max(7, avgSec - 2)}-${Math.min(14, avgSec + 2)} วินาที)
5. ช่อง "visualPrompt" เขียนเป็นภาษาอังกฤษละเอียดระดับภาพยนตร์ เพื่อให้ AI สร้างภาพได้สวยตรงกับเนื้อหาในฉากนั้นๆ และคงลักษณะตัวละครหลักให้สอดคล้องกันทุกฉาก

ตอบกลับเป็น JSON ที่ถูกต้องเท่านั้นตามรูปแบบนี้:
{
  "title": "ชื่อเรื่องภาษาไทยที่น่าดึงดูด",
  "logline": "เรื่องย่อ 1 ประโยคที่ชัดเจน",
  "scenes": [
    {
      "sceneNumber": 1,
      "slugline": "EXT. LOCATION - NIGHT",
      "title": "ชื่อฉากสั้นๆ ภาษาไทย",
      "action": "คำอธิบายภาพและเหตุการณ์ที่เกิดขึ้นในฉากนี้ 2 ประโยคชัดเจน",
      "dialogue": "บทพากย์เล่าเรื่องหรือคำพูดภาษาไทยที่เป็นธรรมชาติ ต่อเนื่องกับฉากก่อนหน้า 2-3 ประโยค",
      "voicePrompt": "พรอมต์กำกับอารมณ์เสียงพากย์เฉพาะฉากนี้ เช่น เสียงทุ้มต่ำ เนิบช้า ลึกลับ เว้นวรรคชวนลุ้น",
      "soundCue": "เสียงประกอบและดนตรีที่เหมาะกับฉากนี้ (ภาษาไทย)",
      "visualPrompt": "Detailed English cinematic storyboard prompt matching ${req.visualStyle}, consistent character appearance, no text",
      "shotType": "Establishing | Wide | Medium | Medium Close-Up | Close-Up | Extreme Close-Up | Over-the-Shoulder | POV | Aerial",
      "cameraMovement": "Static | Slow Dolly In | Dolly Out | Tracking Shot | Pan Left | Pan Right | Crane Up | Handheld",
      "lens": "18mm | 24mm | 35mm | 50mm | 85mm | 135mm",
      "lighting": "บรรยากาศแสงของฉากนี้ (ภาษาไทย)",
      "durationSec": ${avgSec},
      "paletteSeed": "amber | slate | crimson | emerald | monochrome",
      "status": "draft"
    }
  ]
}`
    : `You are a veteran film director and narrative screenwriter in CineFlow AI Studio.
Create a gripping, crystal-clear, cohesive ${safeCount}-scene story totaling ~${targetSec} seconds (~${avgSec}s per scene) strictly based on: "${req.premise}".
Genre: ${req.genre} | Visual Style: ${req.visualStyle}.

CRITICAL STORYTELLING RULES:
1. Build one seamless, easy-to-follow 5-act story across all ${safeCount} scenes (Hook -> Setup with consistent named protagonist -> Escalating cause-and-effect events -> Clear Climax/Reveal -> Satisfying Ending). Every scene MUST directly continue from the previous scene.
2. In "dialogue", write natural continuous voiceover narration or spoken dialogue (~2-3 vivid sentences, ~${avgSec}s of spoken delivery per scene) that flows seamlessly from Scene 1 to Scene ${safeCount}.
3. In "voicePrompt", write a vivid 1-sentence voice-acting direction tailored to that exact scene's emotion, pacing, and tone (e.g., "low mysterious whisper, unhurried pace with a suspenseful pause").
4. Total "durationSec" across all scenes must equal approximately ${targetSec} seconds.
5. Keep character appearance consistent in every "visualPrompt".

Return ONLY valid JSON:
{
  "title": "Compelling film title",
  "logline": "One clear sentence summarizing the complete story",
  "scenes": [
    {
      "sceneNumber": 1,
      "slugline": "EXT. LOCATION - NIGHT",
      "title": "Short scene title",
      "action": "Clear 2-sentence visual description",
      "dialogue": "Natural continuous narration/dialogue for this ~${avgSec}s beat",
      "voicePrompt": "Specific emotional voice-acting direction for this scene",
      "soundCue": "Specific ambient and score cue",
      "visualPrompt": "Detailed English cinematic prompt matching ${req.visualStyle}, no text",
      "shotType": "Establishing | Wide | Medium | Medium Close-Up | Close-Up | Extreme Close-Up | Over-the-Shoulder | POV | Aerial",
      "cameraMovement": "Static | Slow Dolly In | Dolly Out | Tracking Shot | Pan Left | Pan Right | Crane Up | Handheld",
      "lens": "18mm | 24mm | 35mm | 50mm | 85mm | 135mm",
      "lighting": "Concise lighting design note",
      "durationSec": ${avgSec},
      "paletteSeed": "amber | slate | crimson | emerald | monochrome",
      "status": "draft"
    }
  ]
}`;

  const outcome = await callGeminiJson<Omit<AIScriptResponse, "mode" | "scriptContent">>(
    prompt,
    overrideGeminiKey
  );

  if (outcome.data?.scenes?.length) {
    const geminiResult = outcome.data;
    const normalizedScenes = geminiResult.scenes.slice(0, safeCount).map((sc, idx) => ({
      ...sc,
      sceneNumber: idx + 1,
      durationSec: Math.max(5, Math.min(18, Number(sc.durationSec) || avgSec)),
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
      model: outcome.model,
      title: geminiResult.title,
      logline: geminiResult.logline,
      scriptContent,
      scenes: normalizedScenes,
    };
  }

  const fallback = buildStudioEngineScript(req, safeCount, avgSec);
  return {
    ...fallback,
    aiError: outcome.error,
  };
}

function buildStudioEngineScript(
  req: AIScriptRequest,
  count: number,
  avgSec = 10
): AIScriptResponse {
  const premise =
    req.premise.trim() ||
    (req.language === "th"
      ? "นักเดินทางในคืนฝนตกกลางมหานคร"
      : "A lone traveler searching for a lost memory at midnight");
  const isThai = req.language === "th";

  const shortWords = premise.split(/\s+/).slice(0, 5).join(" ");
  const title = isThai ? shortWords : `Untitled: ${shortWords}`;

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
    dialogueTh: (p: string) => string;
    dialogueEn: (p: string) => string;
    sound: string;
  }> = [
    {
      slug: "EXT. OPENING LOCATION - NIGHT",
      titleTh: "เปิดบรรยากาศเริ่มต้น",
      titleEn: "Opening Atmosphere",
      shot: "Establishing",
      move: "Slow Dolly In",
      lens: "24mm",
      lighting: "แสงไฟสีอำพันอบอุ่นตัดเงายามค่ำคืน",
      palette: "amber",
      duration: 6,
      actionTh: (p) =>
        `ภาพมุมกว้างเปิดฉากโลกของ "${p}" บรรยากาศเงียบสงัดจนได้ยินเสียงรอบตัว กล้องค่อยๆ เคลื่อนเข้าหาจุดเริ่มต้นของเหตุการณ์`,
      actionEn: (p) =>
        `Wide establishing frame introducing "${p}". Soft light cuts through evening haze as the camera slowly pushes forward.`,
      dialogueTh: (p) => `ผู้บรรยาย\nคุณเคยได้ยินเรื่อง "${p}" ไหม... เรื่องทั้งหมดเริ่มขึ้นคืนนี้`,
      dialogueEn: (p) => `NARRATOR (V.O.)\nEverything about "${p}" began on a night just like this.`,
      sound: "เสียงบรรยากาศยามค่ำและโน้ตเปียโนแผ่วเบา",
    },
    {
      slug: "INT. MAIN SCENE - NIGHT",
      titleTh: "จุดเริ่มต้นของเหตุการณ์",
      titleEn: "Inciting Moment",
      shot: "Medium Close-Up",
      move: "Static",
      lens: "50mm",
      lighting: "แสงด้านข้างเน้นอารมณ์บนใบหน้า",
      palette: "slate",
      duration: 7,
      actionTh: (p) =>
        `ตัวละครหลักเผชิญหน้ากับสิ่งแรกที่เกี่ยวข้องกับ "${p}" สีหน้าเริ่มเปลี่ยนจากความสงบเป็นความสงสัย`,
      actionEn: (p) =>
        `Our protagonist confronts the first unmistakable sign of "${p}", tension building in stillness.`,
      dialogueTh: (p) => `ตัวเอก\nเดี๋ยวก่อน... นี่มันเกี่ยวกับ "${p}" จริงๆ เหรอ`,
      dialogueEn: (p) => `PROTAGONIST\nWait... is this really connected to "${p}"?`,
      sound: "เสียงลมหายใจและดนตรีสายกดต่ำ",
    },
    {
      slug: "EXT. PASSAGEWAY - NIGHT",
      titleTh: "จังหวะเร่งเร้าและจุดพลิกผัน",
      titleEn: "Escalation",
      shot: "Medium",
      move: "Tracking Shot",
      lens: "35mm",
      lighting: "แสงไฟวาบผ่านเป็นจังหวะ",
      palette: "crimson",
      duration: 6,
      actionTh: (p) =>
        `กล้องเคลื่อนตามอย่างกระชั้นชิดเมื่อเหตุการณ์ของ "${p}" ทวีความเข้มข้นขึ้นจนไม่อาจหันหลังกลับได้`,
      actionEn: (p) =>
        `Tracking shot accelerating through flickering shadows as "${p}" reaches a point of no return.`,
      dialogueTh: () => "",
      dialogueEn: () => "",
      sound: "เสียงฝีเท้า จังหวะหัวใจ และซาวด์เอฟเฟกต์เร่งจังหวะ",
    },
    {
      slug: "INT. CLIMAX - NIGHT",
      titleTh: "จุดพีคของเรื่อง",
      titleEn: "Climax",
      shot: "Close-Up",
      move: "Slow Dolly In",
      lens: "85mm",
      lighting: "แสงเน้นจุดเดียวตัดฉากหลังมืดสนิท",
      palette: "amber",
      duration: 8,
      actionTh: (p) =>
        `กล้องซูมเข้าใกล้ช่วงเวลาสำคัญที่สุดของ "${p}" ความจริงที่ซ่อนอยู่ปรากฏตรงหน้าอย่างชัดเจน`,
      actionEn: (p) =>
        `Tight close-up isolating the decisive moment of "${p}" as the truth finally surfaces.`,
      dialogueTh: (p) => `ตัวเอก\nตอนนี้ฉันเข้าใจแล้ว... ความหมายที่แท้จริงของ "${p}" คือแบบนี้เอง`,
      dialogueEn: (p) => `PROTAGONIST\nNow I finally see what "${p}" really meant.`,
      sound: "เงียบชั่ววินาที ก่อนเสียงดนตรีหลักโหมขึ้น",
    },
    {
      slug: "EXT. ENDING OVERLOOK - DAWN",
      titleTh: "บทสรุปทิ้งท้าย",
      titleEn: "Final Frame",
      shot: "Wide",
      move: "Crane Up",
      lens: "24mm",
      lighting: "แสงยามเช้าสีทองอ่อนตัดหมอกบาง",
      palette: "emerald",
      duration: 7,
      actionTh: (p) =>
        `กล้องยกตัวสูงขึ้นช้าๆ เผยภาพสุดท้ายหลังเรื่องราว "${p}" จบลง ทิ้งความประทับใจไว้ในเฟรมสุดท้าย`,
      actionEn: (p) =>
        `Camera cranes smoothly upward over the quiet aftermath of "${p}", holding the final visual beat.`,
      dialogueTh: (p) => `ผู้บรรยาย\nและนั่นคือเรื่องราวของ "${p}" ที่จะไม่มีวันลืม`,
      dialogueEn: () => `NARRATOR (V.O.)\nSome stories stay with you long after the lights fade.`,
      sound: "คอร์ดเปียโนอุ่นๆ ค่อยๆ จางหาย",
    },
  ];

  const scenes: Omit<Scene, "id">[] = Array.from({ length: count }, (_, idx) => {
    const tpl = beatTemplates[idx % beatTemplates.length];
    return {
      sceneNumber: idx + 1,
      slugline: tpl.slug,
      title: isThai ? tpl.titleTh : tpl.titleEn,
      action: isThai ? tpl.actionTh(premise) : tpl.actionEn(premise),
      dialogue: isThai ? tpl.dialogueTh(premise) : tpl.dialogueEn(premise),
      soundCue: tpl.sound,
      visualPrompt: `${tpl.shot} shot, ${req.visualStyle} aesthetic, ${tpl.slug.toLowerCase()}, inspired by "${premise}", ${tpl.lens} anamorphic lens, atmospheric cinematic lighting, 35mm film grain`,
      shotType: tpl.shot,
      cameraMovement: tpl.move,
      lens: tpl.lens,
      lighting: tpl.lighting,
      durationSec: avgSec || tpl.duration,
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

export async function enhanceSceneWithAI(
  req: AIStoryboardRequest,
  overrideGeminiKey?: string
): Promise<AIStoryboardResponse & { model?: string; aiError?: string }> {
  const prompt = `You are a Director of Photography (DP) assisting in CineFlow AI Studio.
Enhance the cinematography and visual prompt for this scene:
- Scene Title: ${req.sceneTitle}
- Slugline: ${req.slugline}
- Action: ${req.action}
- Project Visual Style: ${req.visualStyle}
- Notes Language: ${req.language === "th" ? "Thai" : "English"}

Return ONLY valid JSON:
{
  "visualPrompt": "Rich English visual generation prompt with framing, atmosphere, lens texture, and color palette",
  "shotType": "Establishing | Wide | Medium | Medium Close-Up | Close-Up | Extreme Close-Up | Over-the-Shoulder | POV | Aerial",
  "cameraMovement": "Static | Slow Dolly In | Dolly Out | Tracking Shot | Pan Left | Pan Right | Crane Up | Handheld",
  "lens": "18mm | 24mm | 35mm | 50mm | 85mm | 135mm",
  "lighting": "Specific lighting setup in ${req.language === "th" ? "Thai" : "English"}",
  "soundCue": "Specific foley/ambient/music note in ${req.language === "th" ? "Thai" : "English"}",
  "directorNotes": "Concise directing tip in ${req.language === "th" ? "Thai" : "English"}"
}`;

  const outcome = await callGeminiJson<Omit<AIStoryboardResponse, "mode">>(
    prompt,
    overrideGeminiKey
  );
  if (outcome.data?.visualPrompt) {
    return {
      mode: "gemini",
      model: outcome.model,
      ...outcome.data,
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
    aiError: outcome.error,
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
