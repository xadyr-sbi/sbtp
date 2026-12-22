import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { base, pages } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = ["", ...Object.keys(pages)].map(path => ({ url: base + path }));
  const host = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!host || !key) return entries;
  const db = createClient(host, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const size = 500;
  for (let start = 0; entries.length < 50000; start += size) {
    const { data, error } = await db.from("berita").select("slug,updated_at")
      .eq("terbit", true).order("id").range(start, start + size - 1);
    if (error) {
      console.warn("Sitemap berita tidak tersedia", error.code);
      break;
    }
    for (const row of data ?? []) {
      if (!row.slug || row.slug === "." || row.slug === "..") continue;
      entries.push({
        url: base + "/berita/" + encodeURIComponent(row.slug),
        lastModified: row.updated_at || undefined,
      });
      if (entries.length === 50000) break;
    }
    if (!data || data.length < size) break;
  }
  return entries;
}
