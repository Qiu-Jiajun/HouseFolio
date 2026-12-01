import type { Metadata } from "next";
import "./globals.css";
import { uiCopy } from "@/content/zh-cn";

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
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <a className="hf-skip hf-button hf-button-primary" href="#page-content">
          {uiCopy.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
