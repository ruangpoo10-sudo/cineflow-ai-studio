import { NextRequest, NextResponse } from "next/server";
import { testAIConnection } from "@/lib/aiEngine";

export async function GET(request: NextRequest) {
  const headerGeminiKey = request.headers.get("x-gemini-key")?.trim() || undefined;
  const headerHfToken = request.headers.get("x-hf-token")?.trim() || undefined;

  const result = await testAIConnection({
    geminiKey: headerGeminiKey,
    hfToken: headerHfToken,
  });

  return NextResponse.json(result);
}
