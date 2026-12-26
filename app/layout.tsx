import type { Metadata } from "next";
import { THEME_BOOTSTRAP } from "@/lib/theme";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocMark — Watermark dokumen pribadi",
  description: "Tambahkan watermark ke PDF atau gambar langsung di browser. Semua file diproses di perangkat Anda.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} /></head>
      <body>{children}</body>
    </html>
  );
}
