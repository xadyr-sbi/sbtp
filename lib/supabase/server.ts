import { createServerClient } from "@supabase/ssr";
import { createClient as createPlain } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function sbServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sbtp-auth" },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            /* dari Server Component: diabaikan, proxy yang memperbarui sesi */
          }
        },
      },
    }
  );
}

// Hanya di server (API route). Memakai kunci rahasia dari Vercel.
export function sbAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel.");
  return createPlain(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function peranSaya() {
  const s = await sbServer();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return { user: null, peran: null as string | null, no: null as string | null };
  const { data } = await s.from("pengguna").select("peran,no_staff").eq("user_id", user.id).maybeSingle();
  return { user, peran: (data?.peran as string) ?? null, no: (data?.no_staff as string) ?? null };
}
