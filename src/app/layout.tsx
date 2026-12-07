import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const notoThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "CineFlow AI Studio — AI Scriptwriting & Storyboard Pre-Production",
  description:
    "Cinema-grade AI web studio for writing screenplays, planning visual storyboards, directing camera shots, managing video projects, and previewing animatics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${plusJakarta.variable} ${notoThai.variable} ${jetbrainsMono.variable} h-full dark`}
    >
      <body className="min-h-full bg-[#0b0c0e] text-[#f3f2ec] antialiased selection:bg-[#e5a93c]/30 selection:text-[#f3f2ec]">
        {children}
      </body>
    </html>
  );
}
