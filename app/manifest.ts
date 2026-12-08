import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SBTP-FSBI PT. Global Way Indonesia",
    short_name: "SBTP-FSBI",
    description: "Dashboard Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f1ec",
    theme_color: "#c8102e",
    lang: "id",
    icons: [
      { src: "/logo.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
