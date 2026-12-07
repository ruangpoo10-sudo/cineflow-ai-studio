"use client";

import React, { useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, Trash2, X } from "lucide-react";

interface ApiKeyModalProps {
  isOpen: boolean;
  currentToken: string;
  onClose: () => void;
  onSaveToken: (token: string) => void;
}

export function ApiKeyModal({
  isOpen,
  currentToken,
  onClose,
  onSaveToken,
}: ApiKeyModalProps) {
  const [tokenInput, setTokenInput] = useState(currentToken);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveToken(tokenInput.trim());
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
                ตั้งค่าคีย์สร้างภาพ AI ฟรี (Hugging Face FLUX)
              </h2>
              <p className="text-[11px] text-[#9fa3ad]">
                ไม่ต้องผูกบัตรเครดิต ได้เครดิตสร้างภาพ FLUX.1 ฟรีทุกเดือน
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
          <div className="p-3.5 rounded-xl bg-[#191d25] border border-white/8 space-y-2 text-xs text-[#cfd2da]">
            <div className="font-medium text-[#f3f2ec]">วิธีรับคีย์ฟรีใน 1 นาที:</div>
            <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-[#a5a9b5] leading-relaxed">
              <li>
                เปิดเว็บ{" "}
                <a
                  href="https://huggingface.co/settings/tokens/new?tokenType=fineGrained"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#e5a93c] hover:underline inline-flex items-center gap-1"
                >
                  <span>Hugging Face Access Tokens</span>
                  <ExternalLink className="w-3 h-3" />
                </a>{" "}
                แล้วสมัคร/เข้าสู่ระบบฟรี
              </li>
              <li>
                ตั้งชื่อ Token อะไรก็ได้ (เช่น <code className="text-[#f3f2ec]">cineflow</code>)
                แล้วเลื่อนลงไปติ๊กช่อง{" "}
                <strong className="text-[#f3f2ec]">
                  Make calls to Inference Providers
                </strong>
              </li>
              <li>
                กด <strong>Create token</strong> → คัดลอกรหัสที่ขึ้นต้นด้วย{" "}
                <code className="text-[#e5a93c]">hf_...</code> มาวางด้านล่าง
              </li>
            </ol>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#e5e6eb] block mb-1.5">
              Hugging Face Access Token (`hf_...`)
            </span>
            <input
              id="input-hf-token"
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="วางรหัส hf_xxxxxxxxxxxxxxxxxx ที่นี่..."
              className="w-full h-10 px-3 rounded-xl bg-[#0d0f13] border border-white/12 text-xs font-mono text-[#f3f2ec] placeholder:text-[#5c606d] focus:outline-none focus:border-[#e5a93c]/70"
            />
          </label>

          {currentToken && (
            <div className="flex items-center justify-between text-[11px] text-[#34c77b]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                บันทึกคีย์ไว้ในเครื่องนี้เรียบร้อยแล้ว
              </span>
              <button
                type="button"
                onClick={() => {
                  setTokenInput("");
                  onSaveToken("");
                }}
                className="text-[#e05a5a] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>ลบคีย์</span>
              </button>
            </div>
          )}

          <p className="text-[11px] text-[#7c808d] leading-relaxed">
            คีย์จะถูกเก็บไว้เฉพาะในเบราว์เซอร์เครื่องคุณเท่านั้น (หรือจะนำไปใส่ใน Vercel
            Environment Variables ชื่อ <code className="text-[#cfd2da]">HF_TOKEN</code>{" "}
            เพื่อให้ใช้ได้ทุกเครื่องก็ได้เช่นกัน)
          </p>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#cfd2da] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              id="btn-save-hf-token"
              type="submit"
              className="h-9 px-5 rounded-xl bg-[#e5a93c] hover:bg-[#f2bc57] text-[#0b0c0e] text-xs font-semibold cursor-pointer"
            >
              บันทึกและใช้งานทันที
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
