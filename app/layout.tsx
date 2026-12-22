import PantauSesi from "@/components/PantauSesi";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ToastHost } from "@/components/ui";
import { NavProgress } from "@/components/Loading";
import RevealInit from "@/components/RevealInit";
import "./globals.css";
import "./future.css";
import "./bara.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://fsbimadiun.or.id"),
  title: "SBTP-FSBI Madiun | PT. Global Way Indonesia",
  description: "Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen (SBTP-FSBI) PT. Global Way Indonesia, Madiun. Berita, informasi, dan layanan anggota serikat.",
  keywords: ["SBTP", "FSBI", "FSBI Madiun", "SBTP-FSBI", "serikat buruh Madiun", "serikat pekerja Madiun", "PT Global Way Indonesia"],
  appleWebApp: { capable: true, title: "SBTP-FSBI", statusBarStyle: "default" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://fsbimadiun.or.id",
    siteName: "SBTP-FSBI Madiun",
    title: "SBTP-FSBI Madiun | PT. Global Way Indonesia",
    description: "Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen, PT. Global Way Indonesia, Madiun.",
    images: [{ url: "/logo.png", width: 300, height: 300, alt: "Logo SBTP-FSBI" }],
  },
  twitter: { card: "summary", title: "SBTP-FSBI Madiun | PT. Global Way Indonesia", description: "Serikat Buruh Tingkat Perusahaan – FSBI, PT. Global Way Indonesia, Madiun.", images: ["/logo.png"] },
};
export const viewport: Viewport = { themeColor: "#c8102e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="icon" type="image/png" sizes="192x192" href="/icon.png" />
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('tema');document.documentElement.setAttribute('data-tema',t==='terang'?'terang':'gelap')}catch(e){document.documentElement.setAttribute('data-tema','terang')}document.documentElement.classList.add('anim')" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <PantauSesi />
        <Suspense><NavProgress /></Suspense>
        <Suspense><RevealInit /></Suspense>
        {children}
        <ToastHost />
        <div id="print" />
      </body>
    </html>
  );
}
