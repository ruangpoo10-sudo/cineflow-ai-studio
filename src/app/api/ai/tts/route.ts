import { NextRequest, NextResponse } from "next/server";
import { generateVoiceoverWithAI } from "@/lib/aiEngine";
import { VoicePresetId } from "@/lib/types";

export const maxDuration = 45;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      text?: string;
      voicePreset?: VoicePresetId;
      voicePrompt?: string;
    };
    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json({ error: "กรุณาระบุข้อความเสียงพากย์" }, { status: 400 });
    }

    const headerGeminiKey = request.headers.get("x-gemini-key")?.trim() || undefined;

    const result = await generateVoiceoverWithAI(text, {
      voicePreset: body.voicePreset,
      voicePrompt: body.voicePrompt,
      overrideApiKey: headerGeminiKey,
    });
    if (result.audioBase64) {
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: result.error || "ไม่สามารถสร้างเสียงพากย์ AI ได้" },
      { status: 502 }
    );
  } catch {
    return NextResponse.json({ error: "เกิดข้อผิดพลาดระหว่างสร้างเสียงพากย์" }, { status: 500 });
  }
}
