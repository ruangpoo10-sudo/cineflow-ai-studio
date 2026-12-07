import { NextRequest, NextResponse } from "next/server";
import { enhanceSceneWithAI } from "@/lib/aiEngine";
import { AIStoryboardRequest } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AIStoryboardRequest>;
    if (!body.action && !body.slugline && !body.sceneTitle) {
      return NextResponse.json(
        { error: "กรุณาระบุข้อมูลฉากก่อนให้ AI ช่วยแนะนำ" },
        { status: 400 }
      );
    }

    const headerGeminiKey = request.headers.get("x-gemini-key")?.trim() || undefined;

    const result = await enhanceSceneWithAI(
      {
        sceneTitle: body.sceneTitle || "Untitled Scene",
        slugline: body.slugline || "INT. STUDIO - NIGHT",
        action: body.action || "Character enters the frame.",
        visualStyle: body.visualStyle || "Neo-Noir Tungsten",
        language: body.language === "en" ? "en" : "th",
      },
      headerGeminiKey
    );

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถวิเคราะห์มุมกล้องได้" },
      { status: 500 }
    );
  }
}
