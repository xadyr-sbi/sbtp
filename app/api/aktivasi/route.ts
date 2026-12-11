import { NextResponse } from "next/server";
import { sbAdmin } from "@/lib/supabase/server";
import { emailAnggota } from "@/lib/types";
import { asalSah, sidikIp, tolakAsal } from "@/lib/aman";

const JAM = 60 * 60 * 1000;
const BATAS_NO = 5;   // salah per No. Staff per jam
const BATAS_IP = 20;  // salah per perangkat/jaringan per jam
type Admin = ReturnType<typeof sbAdmin>;
async function jumlahGagal(a: Admin, kunci: string) {
  const { count, error } = await a.from("percobaan").select("id", { count: "exact", head: true }).eq("kunci", kunci).gte("waktu", new Date(Date.now() - JAM).toISOString());
  return error ? 0 : count || 0; // tabel belum dipasang -> jangan halangi aktivasi
}
async function catatGagal(a: Admin, kunci: string[]) {
  const waktu = new Date().toISOString();
  await a.from("percobaan").insert(kunci.map((k) => ({ kunci: k, waktu })));
  await a.from("percobaan").delete().lt("waktu", new Date(Date.now() - 48 * JAM).toISOString());
}

const digit = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/**
 * Aktivasi akun anggota.
 * - Pertama kali: No. Staff + NIK KTP (dicocokkan dengan data karyawan).
 * - Ganti kata sandi / akun sudah aktif: No. Staff + kode dari pengurus.
 */
export async function POST(req: Request) {
  if (!asalSah(req)) return tolakAsal();
  try {
    const { no, nik, kode, password, lahir } = (await req.json()) as { no?: string; nik?: string; kode?: string; password?: string; lahir?: string };
    const n = String(no || "").trim();
    if (!n) return NextResponse.json({ error: "Isi No. Staff." }, { status: 400 });
    if (!password || password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
    if (password.length > 72) return NextResponse.json({ error: "Kata sandi terlalu panjang." }, { status: 400 });
    if (n.length > 20) return NextResponse.json({ error: "No. Staff tidak valid." }, { status: 400 });
    await new Promise((r) => setTimeout(r, 700)); // memperlambat tebak-tebakan

    const a = sbAdmin();
    const kNo = "aktivasi:no:" + n, kIp = "aktivasi:ip:" + (await sidikIp(req));
    const [gNo, gIp] = await Promise.all([jumlahGagal(a, kNo), jumlahGagal(a, kIp)]);
    if (gNo >= BATAS_NO || gIp >= BATAS_IP)
      return NextResponse.json({ error: "Terlalu banyak percobaan yang salah. Demi keamanan, tunggu 1 jam lalu coba lagi, atau minta bantuan pengurus." }, { status: 429 });
    const { data: kar } = await a.from("karyawan").select("nama,nik,serikat,lahir,status").eq("no_staff", n).maybeSingle();
    const { data: ada } = await a.from("pengguna").select("user_id").eq("peran", "anggota").eq("no_staff", n).maybeSingle();

    if (kode) {
      const { data: akt } = await a.from("aktivasi").select("kode,dipakai").eq("no_staff", n).maybeSingle();
      const kodeOk = !!(akt && !akt.dipakai && String(akt.kode).toUpperCase() === String(kode).trim().toUpperCase());
      const nikOk = !!(kar && digit(kar.nik).length >= 8 && digit(kar.nik) === digit(nik));
      const lahirOk = !!(kar && kar.lahir && String(kar.lahir).slice(0, 10) === String(lahir).slice(0, 10));
      if (!kodeOk || !nikOk || !lahirOk) {
        await catatGagal(a, [kNo, kIp]);
        return NextResponse.json({ error: "Data tidak cocok. Periksa lagi kode dari pengurus, NIK KTP, dan tanggal lahir. Bila NIK/tanggal lahir di data salah atau kosong, hubungi pengurus." }, { status: 400 });
      }
    } else {
      const ok = kar && digit(kar.nik).length >= 8 && digit(kar.nik) === digit(nik);
      if (!ok) await catatGagal(a, [kNo, kIp]);
      if (!ok) return NextResponse.json({ error: "No. Staff dan NIK KTP tidak cocok dengan data karyawan. Periksa lagi, atau hubungi pengurus." }, { status: 400 });
      if (ada) return NextResponse.json({ error: "Akun untuk No. Staff ini sudah aktif. Silakan masuk. Lupa kata sandi? Minta kode ke pengurus." }, { status: 400 });
    }
    if (!kar || !kar.serikat) return NextResponse.json({ error: "No. Staff ini tidak tercatat sebagai anggota serikat. Hubungi pengurus." }, { status: 400 });
    if (String(kar.status || "").toUpperCase() !== "AKTIF") return NextResponse.json({ error: "No. Staff ini berstatus tidak aktif bekerja, jadi tidak bisa aktivasi. Hubungi pengurus." }, { status: 400 });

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
    console.error("aktivasi", e);
    return NextResponse.json({ error: "Aktivasi gagal. Coba lagi beberapa saat, atau hubungi pengurus." }, { status: 500 });
  }
}
