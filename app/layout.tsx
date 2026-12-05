import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "스냅 일본어 단어장 · 사진 한 장이면 암기장 완성",
  description:
    "프린트·교재·손글씨 단어장 사진을 올리면 AI가 일본어 단어와 뜻을 뽑아 목록·플래시카드·4지선다 퀴즈로 만들어 주는 무료 단어장.",
  applicationName: "스냅 일본어 단어장",
  keywords: ["일본어 단어장", "일본어 암기", "플래시카드", "JLPT", "사진 단어장", "Gemini"],
  openGraph: {
    title: "스냅 일본어 단어장",
    description: "사진 한 장이면 나만의 일본어 암기장이 만들어져요.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf6e3" },
    { media: "(prefers-color-scheme: dark)", color: "#15130d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
