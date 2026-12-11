import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://obud-saju-exersice.vercel.app";
const title = "내 사주에 맞는 운동이 따로 있다고?";
const description = "태어난 날짜와 시간으로 알아보는 나의 운동 팔자. 사주로 보는 나의 운동 성향과 어울리는 운동 TOP 3.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: {
    title,
    description,
    url: siteUrl,
    siteName: "운동사주",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "운동사주" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF5E3" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1611" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 테마는 기기 설정(prefers-color-scheme)만 따름. 예전 전환 버튼으로 고정해 둔 값은 지움 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{localStorage.removeItem("theme")}catch(e){}`,
          }}
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
