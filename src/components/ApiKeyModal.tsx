"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

interface ApiKeyModalProps {
  isOpen: boolean;
  currentGeminiKey: string;
  currentHfToken: string;
  onClose: () => void;
  onSaveKeys: (keys: { geminiKey: string; hfToken: string }) => void;
}

interface ConnectionStatus {
  hasEnvGeminiKey: boolean;
  hasEnvHfToken: boolean;
  geminiOk: boolean;
  geminiModel?: string;
  geminiError?: string;
  ttsModels?: string[];
}

export function ApiKeyModal({
  isOpen,
  currentGeminiKey,
  currentHfToken,
  onClose,
  onSaveKeys,
}: ApiKeyModalProps) {
  const [geminiInput, setGeminiInput] = useState(currentGeminiKey);
  const [hfInput, setHfInput] = useState(currentHfToken);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const headers: Record<string, string> = {};
      if (geminiInput.trim()) headers["x-gemini-key"] = geminiInput.trim();
      if (hfInput.trim()) headers["x-hf-token"] = hfInput.trim();

      const res = await fetch("/api/ai/status", { headers });
      const data = (await res.json()) as ConnectionStatus;
      setStatus(data);
    } catch {
      setStatus({
        hasEnvGeminiKey: false,
        hasEnvHfToken: false,
        geminiOk: false,
        geminiError: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ทดสอบได้",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKeys({
      geminiKey: geminiInput.trim(),
      hfToken: hfInput.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-[#14171d] border border-white/12 shadow-2xl overflow-hidden my-6 sm:my-auto">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#e5a93c]/15 border border-[#e5a93c]/35 flex items-center justify-center text-[#e5a93c]">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#f3f2ec]">
                ตั้งค่า & ทดสอบคีย์ AI
              </h2>
              <p className="text-[11px] text-[#9fa3ad]">
                ตรวจสอบว่า Gemini API ใช้งานได้จริงหรือไม่ หรือใส่คีย์ใหม่ได้ทันที
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8e929e] hover:text-white hover:bg-white/8 cursor-pointer"
            aria-label="ปิดหน้าต่างตั้งค่าคีย์"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Live Connection Diagnostic Button */}
          <div className="p-3.5 rounded-xl bg-[#191d25] border border-white/8 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#f3f2ec]">
                เช็กสถานะการเชื่อมต่อ Gemini AI
              </span>
              <button
                id="btn-test-ai-connection"
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="h-7 px-2.5 rounded-lg bg-[#e5a93c]/18 hover:bg-[#e5a93c]/28 border border-[#e5a93c]/45 text-[11px] font-medium text-[#f2bc57] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{testing ? "กำลังทดสอบ..." : "ทดสอบตอนนี้"}</span>
              </button>
            </div>

            {status && (
              <div
                className={`p-2.5 rounded-lg text-[11px] leading-relaxed border ${
                  status.geminiOk
                    ? "bg-[#34c77b]/12 border-[#34c77b]/35 text-[#8cf0ba]"
                    : "bg-[#e05a5a]/12 border-[#e05a5a]/35 text-[#f7b1b1]"
                }`}
              >
                {status.geminiOk ? (
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">เชื่อมต่อ Gemini AI สำเร็จ!</div>
                      <div className="opacity-85 mt-0.5">
                        โมเดลเขียนบท:{" "}
                        <code className="font-mono">{status.geminiModel}</code>
                      </div>
                      <div className="opacity-85 mt-0.5">
                        โมเดลเสียงพากย์ TTS:{" "}
                        {status.ttsModels && status.ttsModels.length > 0 ? (
                          <code className="font-mono">
                            {status.ttsModels.slice(0, 2).join(", ")}
                          </code>
                        ) : (
                          <span>กำลังลองใช้ gemini-3.8-flash-tts อัตโนมัติ</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        ยังเชื่อมต่อ Gemini ไม่ได้ (Vercel Env:{" "}
                        {status.hasEnvGeminiKey ? "พบคีย์แล้ว" : "ไม่พบคีย์"})
                      </div>
                      <div className="mt-1 opacity-90 break-words">
                        {status.geminiError}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Gemini Key Override */}
          <label className="block">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#e5e6eb]">
                Gemini API Key (ไม่บังคับ — ถ้าตั้งใน Vercel แล้วเว้นว่างได้)
              </span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-[#e5a93c] hover:underline inline-flex items-center gap-0.5"
              >
                <span>รับคีย์</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
            <input
              id="input-gemini-key"
              type="password"
              value={geminiInput}
              onChange={(e) => setGeminiInput(e.target.value)}
              placeholder="วางคีย์ Gemini (AQ.... หรือ AIza...) เพื่อทดสอบทันที"
              className="w-full h-9 px-3 rounded-xl bg-[#0d0f13] border border-white/12 text-xs font-mono text-[#f3f2ec] placeholder:text-[#5c606d] focus:outline-none focus:border-[#e5a93c]/70"
            />
          </label>

          {/* Hugging Face Token */}
          <label className="block">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#e5e6eb]">
                Hugging Face Token (สำหรับสร้างภาพ FLUX — ไม่บังคับ)
              </span>
              <a
                href="https://huggingface.co/settings/tokens/new?tokenType=fineGrained"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-[#e5a93c] hover:underline inline-flex items-center gap-0.5"
              >
                <span>สร้าง Token</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
            <input
              id="input-hf-token"
              type="password"
              value={hfInput}
              onChange={(e) => setHfInput(e.target.value)}
              placeholder="วางรหัส hf_xxxxxxxxxxxxxxxxxx"
              className="w-full h-9 px-3 rounded-xl bg-[#0d0f13] border border-white/12 text-xs font-mono text-[#f3f2ec] placeholder:text-[#5c606d] focus:outline-none focus:border-[#e5a93c]/70"
            />
          </label>

          <p className="text-[11px] text-[#7c808d] leading-relaxed">
            คีย์ที่ใส่ในหน้านี้จะเก็บไว้เฉพาะในเบราว์เซอร์เครื่องคุณ และส่งไปใช้งานทันทีโดยไม่ต้อง
            Redeploy บน Vercel ครับ
          </p>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#cfd2da] cursor-pointer"
            >
              ปิด
            </button>
            <button
              id="btn-save-hf-token"
              type="submit"
              className="h-9 px-5 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold cursor-pointer"
            >
              บันทึกคีย์
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
