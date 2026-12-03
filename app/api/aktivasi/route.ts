import { NextResponse } from "next/server";
import { sbAdmin } from "@/lib/supabase/server";
import { emailAnggota } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const { no, kode, password } = (await req.json()) as { no?: string; kode?: string; password?: string };
    const n = String(no || "").trim();
    const k = String(kode || "").trim().toUpperCase();
    if (!n || !k) return NextResponse.json({ error: "Isi No. Staff dan kode aktivasi." }, { status: 400 });
    if (!password || password.length < 6) return NextResponse.json({ error: "Kata sandi minimal 6 karakter." }, { status: 400 });
    await new Promise((r) => setTimeout(r, 600)); // memperlambat tebak-tebakan kode

    const a = sbAdmin();
    const { data: akt } = await a.from("aktivasi").select("kode,dipakai").eq("no_staff", n).maybeSingle();
    if (!akt || akt.dipakai || String(akt.kode).toUpperCase() !== k)
      return NextResponse.json({ error: "No. Staff atau kode aktivasi salah, atau kode sudah dipakai. Minta kode baru ke pengurus." }, { status: 400 });

    const { data: kar } = await a.from("karyawan").select("nama,serikat").eq("no_staff", n).maybeSingle();
    if (!kar || !kar.serikat) return NextResponse.json({ error: "No. Staff ini tidak tercatat sebagai anggota serikat." }, { status: 400 });

    const { data: ada } = await a.from("pengguna").select("user_id").eq("peran", "anggota").eq("no_staff", n).maybeSingle();
    if (ada) {
      const { error } = await a.auth.admin.updateUserById(ada.user_id, { password });
      if (error) throw error;
    } else {
      const { data, error } = await a.auth.admin.createUser({ email: emailAnggota(n), password, email_confirm: true, user_metadata: { no_staff: n, nama: kar.nama } });
      if (error) throw error;
      const { error: e2 } = await a.from("pengguna").insert({ user_id: data.user.id, peran: "anggota", no_staff: n, nama: kar.nama });
      if (e2) throw e2;
    }
    await a.from("aktivasi").update({ dipakai: new Date().toISOString() }).eq("no_staff", n);
    return NextResponse.json({ ok: true, email: emailAnggota(n) });
  } catch (e) {
    return NextResponse.json({ error: "Aktivasi gagal: " + (e as Error).message }, { status: 500 });
  }
}
