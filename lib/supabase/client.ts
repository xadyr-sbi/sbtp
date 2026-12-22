"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Di browser, Supabase diakses lewat proxy Vercel (/sb) karena domain
// supabase.co diblokir sebagian provider internet di Indonesia.
export const COOKIE = "sbtp-auth";
let client: SupabaseClient | null = null;

export function sb(): SupabaseClient {
  if (client) return client;
  const url =
    typeof window !== "undefined"
      ? window.location.origin + "/sb"
      : process.env.NEXT_PUBLIC_SUPABASE_URL!;
  client = createBrowserClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    // Simpan sesi di browser dan perbarui token melalui Supabase.
    auth: { persistSession: true, autoRefreshToken: true },
    cookieOptions: { name: COOKIE },
  });
  return client;
}

export function fileUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${typeof window !== "undefined" ? window.location.origin : ""}/sb/storage/v1/object/public/baca/${encodeURIComponent(path)}`;
}
