import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "商品视频复刻生成器",
  description: "上传产品图与参考视频，生成复刻方案、九宫格运镜和 Seedance 视频",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "商品视频复刻生成器"
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
