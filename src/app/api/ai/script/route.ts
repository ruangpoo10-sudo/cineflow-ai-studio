import { NextRequest, NextResponse } from "next/server";
import { generateAIScript } from "@/lib/aiEngine";
import { AIScriptRequest } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AIScriptRequest>;
    if (!body.premise || !body.premise.trim()) {
      return NextResponse.json(
        { error: "กรุณาระบุไอเดียหรือพล็อตเรื่องก่อนสร้างบท" },
        { status: 400 }
      );
    }

    const headerGeminiKey = request.headers.get("x-gemini-key")?.trim() || undefined;

    const result = await generateAIScript(
      {
        premise: body.premise.trim(),
        genre: body.genre?.trim() || "Horror / Ghost Story",
        visualStyle: body.visualStyle || "Neo-Noir Tungsten",
        sceneCount: Number(body.sceneCount) || 9,
        targetDurationSec: Number(body.targetDurationSec) || 90,
        language: body.language === "en" ? "en" : "th",
      },
      headerGeminiKey
    );

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถสร้างสคริปต์ได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
