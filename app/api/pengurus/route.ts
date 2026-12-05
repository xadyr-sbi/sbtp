import { NextResponse } from "next/server";
import { peranSaya, sbAdmin } from "@/lib/supabase/server";
import { asalSah, tolakAsal } from "@/lib/aman";

// Menambah akun pengurus baru. Hanya bisa dipanggil oleh pengurus yang sudah login.
export async function POST(req: Request) {
  if (!asalSah(req)) return tolakAsal();
  const { peran } = await peranSaya();
  if (peran !== "pengurus") return NextResponse.json({ error: "Khusus pengurus." }, { status: 403 });
  try {
    const { email, password, nama } = (await req.json()) as { email?: string; password?: string; nama?: string };
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
    if (!password || password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
    if (password.length > 72 || email.length > 120 || (nama || "").length > 80) return NextResponse.json({ error: "Isian terlalu panjang." }, { status: 400 });
    const a = sbAdmin();
    const { data, error } = await a.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    const { error: e2 } = await a.from("pengguna").insert({ user_id: data.user.id, peran: "pengurus", nama: nama || null });
    if (e2) throw e2;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
