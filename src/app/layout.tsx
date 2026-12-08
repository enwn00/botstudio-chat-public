import type { Metadata, Viewport } from "next";
// 글꼴은 npm 꾸러미(@fontsource-variable/noto-sans-kr, OFL)에서 가져와 화면과 함께 묶는다.
// next/font/google 은 빌드할 때 Google 글꼴 서버에서 받아 오는데, 그 요청이 끊기면 빌드가 실패한다(맥이 바쁠 때 실제로 실패했다).
// 본문 글꼴은 Pretendard(OFL), 한글이 없는 글자 · 꾸러미가 못 오는 경우는 Noto Sans KR 로 받친다.
import "@fontsource-variable/pretendard";
import "@fontsource-variable/noto-sans-kr";
import "./globals.css";

export const metadata: Metadata = { title: "챗봇", description: "궁금한 점을 물어보세요" };
// 챗봇은 늘 밝은 화면이다(4-U 결정) — 색은 봇마다 스킨이 정하고, 기기의 어두운 모드는 따르지 않는다. 브라우저에도 밝은 화면이라고 알린다
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
