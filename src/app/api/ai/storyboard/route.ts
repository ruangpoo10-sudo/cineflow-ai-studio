import { NextRequest, NextResponse } from "next/server";
import { enhanceSceneWithAI } from "@/lib/aiEngine";
import { AIStoryboardRequest } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AIStoryboardRequest>;
    if (!body.action && !body.slugline && !body.sceneTitle) {
      return NextResponse.json(
        { error: "Scene context is required." },
        { status: 400 }
      );
    }

    const result = await enhanceSceneWithAI({
      sceneTitle: body.sceneTitle || "Untitled Scene",
      slugline: body.slugline || "INT. STUDIO - NIGHT",
      action: body.action || "Character enters the frame.",
      visualStyle: body.visualStyle || "Neo-Noir Tungsten",
      language: body.language === "en" ? "en" : "th",
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to enhance scene cinematography." },
      { status: 500 }
    );
  }
}
