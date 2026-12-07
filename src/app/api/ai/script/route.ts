import { NextRequest, NextResponse } from "next/server";
import { generateAIScript } from "@/lib/aiEngine";
import { AIScriptRequest } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AIScriptRequest>;
    if (!body.premise || !body.premise.trim()) {
      return NextResponse.json(
        { error: "Please provide a story premise or concept." },
        { status: 400 }
      );
    }

    const result = await generateAIScript({
      premise: body.premise.trim(),
      genre: body.genre?.trim() || "Neo-Noir Drama",
      visualStyle: body.visualStyle || "Neo-Noir Tungsten",
      sceneCount: Number(body.sceneCount) || 4,
      language: body.language === "en" ? "en" : "th",
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to generate script. Please try again." },
      { status: 500 }
    );
  }
}
