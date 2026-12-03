import { createClient } from "@supabase/supabase-js";

/** Klien Supabase untuk halaman server publik (tanpa login). */
export function sbPublik() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
