import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ToastHost } from "@/components/ui";
import { NavProgress } from "@/components/Loading";
import RevealInit from "@/components/RevealInit";
import "./globals.css";

export const metadata: Metadata = {
  title: "SBTP-FSBI PT. Global Way Indonesia",
  description: "Dashboard Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen",
  icons: { icon: "/logo.png", apple: "/logo.png" },
  appleWebApp: { capable: true, title: "SBTP-FSBI", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#c8102e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('tema');document.documentElement.setAttribute('data-tema',t==='gelap'?'gelap':'terang')}catch(e){document.documentElement.setAttribute('data-tema','terang')}document.documentElement.classList.add('anim')" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Suspense><NavProgress /></Suspense>
        <Suspense><RevealInit /></Suspense>
        {children}
        <ToastHost />
        <div id="print" />
      </body>
    </html>
  );
}
