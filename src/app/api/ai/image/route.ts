import { NextRequest, NextResponse } from "next/server";
import { AIImageRequest, generateSceneImageWithAI } from "@/lib/aiEngine";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AIImageRequest>;
    if (!body.prompt || !body.prompt.trim()) {
      return NextResponse.json(
        { error: "กรุณาระบุคำอธิบายภาพ (Prompt) ก่อนสร้างภาพ AI" },
        { status: 400 }
      );
    }

    const headerHfToken = request.headers.get("x-hf-token")?.trim() || undefined;
    const headerGeminiKey = request.headers.get("x-gemini-key")?.trim() || undefined;

    const result = await generateSceneImageWithAI({
      prompt: body.prompt.trim(),
      sceneTitle: body.sceneTitle,
      slugline: body.slugline,
      visualStyle: body.visualStyle || "Neo-Noir Tungsten",
      aspectRatio: body.aspectRatio || "16:9",
      hfToken: headerHfToken,
      geminiKey: headerGeminiKey,
    });

    if (
      (result.mode === "huggingface" ||
        result.mode === "gemini" ||
        result.mode === "pollinations") &&
      result.imageUrl
    ) {
      return NextResponse.json(result);
    }

    return NextResponse.json(
      {
        mode: "fallback",
        error: result.error || "ไม่สามารถสร้างภาพ AI ได้ในขณะนี้",
      },
      { status: 502 }
    );
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดระหว่างสร้างภาพ AI" },
      { status: 500 }
    );
  }
}
