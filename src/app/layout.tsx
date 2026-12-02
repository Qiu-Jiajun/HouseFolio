import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { uiCopy } from "@/content/zh-cn";

const digits = localFont({ src: "../../public/fonts/keytag-display.ttf", variable: "--font-keytag", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "HouseFolio",
  description: "私人找房决策管理工具",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`h-full antialiased ${digits.variable}`}>
      <body className="min-h-full flex flex-col font-sans">
        <a className="hf-skip hf-button hf-button-primary" href="#page-content">
          {uiCopy.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
