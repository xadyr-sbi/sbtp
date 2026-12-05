import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/p$", "/p/", "/anggota", "/api/", "/sb/", "/aktivasi"] }] };
}
