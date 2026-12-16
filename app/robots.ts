import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/p$", "/p/", "/anggota", "/aktivasi", "/masuk", "/lupa", "/kuis", "/game", "/api/", "/sb/"],
      },
    ],
    sitemap: "https://fsbimadiun.or.id/sitemap.xml",
    host: "https://fsbimadiun.or.id",
  };
}
