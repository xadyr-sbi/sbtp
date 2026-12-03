import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dashboard SBTP-FSBI",
  description: "Dashboard Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
