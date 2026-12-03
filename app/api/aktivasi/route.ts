import { NextResponse } from "next/server";
import { sbAdmin } from "@/lib/supabase/server";
import { emailAnggota } from "@/lib/types";

const digit = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/**
 * Aktivasi akun anggota.
 * - Pertama kali: No. Staff + NIK KTP (dicocokkan dengan data karyawan).
 * - Ganti kata sandi / akun sudah aktif: No. Staff + kode dari pengurus.
 */
export async function POST(req: Request) {
  try {
    const { no, nik, kode, password } = (await req.json()) as { no?: string; nik?: string; kode?: string; password?: string };
    const n = String(no || "").trim();
    if (!n) return NextResponse.json({ error: "Isi No. Staff." }, { status: 400 });
    if (!password || password.length < 6) return NextResponse.json({ error: "Kata sandi minimal 6 karakter." }, { status: 400 });
    await new Promise((r) => setTimeout(r, 700)); // memperlambat tebak-tebakan

    const a = sbAdmin();
    const { data: kar } = await a.from("karyawan").select("nama,nik,serikat").eq("no_staff", n).maybeSingle();
    const { data: ada } = await a.from("pengguna").select("user_id").eq("peran", "anggota").eq("no_staff", n).maybeSingle();

    if (kode) {
      const { data: akt } = await a.from("aktivasi").select("kode,dipakai").eq("no_staff", n).maybeSingle();
      if (!akt || akt.dipakai || String(akt.kode).toUpperCase() !== String(kode).trim().toUpperCase())
        return NextResponse.json({ error: "No. Staff atau kode salah, atau kode sudah dipakai. Minta kode baru ke pengurus." }, { status: 400 });
    } else {
      const ok = kar && digit(kar.nik).length >= 8 && digit(kar.nik) === digit(nik);
      if (!ok) return NextResponse.json({ error: "No. Staff dan NIK KTP tidak cocok dengan data karyawan. Periksa lagi, atau hubungi pengurus." }, { status: 400 });
      if (ada) return NextResponse.json({ error: "Akun untuk No. Staff ini sudah aktif. Silakan masuk. Lupa kata sandi? Minta kode ke pengurus." }, { status: 400 });
    }
    if (!kar || !kar.serikat) return NextResponse.json({ error: "No. Staff ini tidak tercatat sebagai anggota serikat. Hubungi pengurus." }, { status: 400 });

    if (ada) {
      const { error } = await a.auth.admin.updateUserById(ada.user_id, { password });
      if (error) throw error;
    } else {
      const { data, error } = await a.auth.admin.createUser({ email: emailAnggota(n), password, email_confirm: true, user_metadata: { no_staff: n, nama: kar.nama } });
      if (error) throw error;
      const { error: e2 } = await a.from("pengguna").insert({ user_id: data.user.id, peran: "anggota", no_staff: n, nama: kar.nama });
      if (e2) throw e2;
    }
    if (kode) await a.from("aktivasi").update({ dipakai: new Date().toISOString() }).eq("no_staff", n);
    return NextResponse.json({ ok: true, email: emailAnggota(n) });
  } catch (e) {
    return NextResponse.json({ error: "Aktivasi gagal: " + (e as Error).message }, { status: 500 });
  }
}
