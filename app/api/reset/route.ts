import { NextResponse } from "next/server";
import crypto from "crypto";
import { sbAdmin } from "@/lib/supabase/server";
import { emailAnggota } from "@/lib/types";
import { asalSah, sidikIp, tolakAsal } from "@/lib/aman";
import { kirimEmail, emailKodeReset } from "@/lib/email";

export const runtime = "nodejs";

const JAM = 60 * 60 * 1000;
const BATAS_NO = 5;   // salah per No. Staff per jam
const BATAS_IP = 20;  // salah per perangkat/jaringan per jam
type Admin = ReturnType<typeof sbAdmin>;

async function jumlahGagal(a: Admin, kunci: string) {
  const { count, error } = await a.from("percobaan").select("id", { count: "exact", head: true }).eq("kunci", kunci).gte("waktu", new Date(Date.now() - JAM).toISOString());
  return error ? 0 : count || 0;
}
async function catatGagal(a: Admin, kunci: string[]) {
  const waktu = new Date().toISOString();
  await a.from("percobaan").insert(kunci.map((k) => ({ kunci: k, waktu })));
  await a.from("percobaan").delete().lt("waktu", new Date(Date.now() - 48 * JAM).toISOString());
}

const digit = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const hashKode = (kode: string, no: string) => crypto.createHash("sha256").update(`${kode.trim()}:${no.trim()}`).digest("hex");
const emailValid = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export async function POST(req: Request) {
  if (!asalSah(req)) return tolakAsal();
  try {
    const b = (await req.json()) as { tahap?: string; no?: string; nik?: string; lahir?: string; email?: string; kode?: string; password?: string };
    const n = String(b.no || "").trim();
    if (!n || n.length > 20) return NextResponse.json({ error: "No. Staff tidak valid." }, { status: 400 });
    await new Promise((r) => setTimeout(r, 600)); // memperlambat tebak-tebakan

    const a = sbAdmin();
    const kNo = "reset:no:" + n, kIp = "reset:ip:" + (await sidikIp(req));
    const [gNo, gIp] = await Promise.all([jumlahGagal(a, kNo), jumlahGagal(a, kIp)]);
    if (gNo >= BATAS_NO || gIp >= BATAS_IP)
      return NextResponse.json({ error: "Terlalu banyak percobaan. Demi keamanan, tunggu 1 jam lalu coba lagi." }, { status: 429 });

    // ---------- Tahap 1: minta kode ----------
    if (b.tahap === "minta" || b.tahap === "cek-login") {
      const email = String(b.email || "").trim();
      if (b.tahap === "minta" && !emailValid(email)) return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });

      const { data: kar, error: gagalKar } = await a.from("karyawan").select("nama,nik,serikat,lahir").eq("no_staff", n).maybeSingle();
      const { data: ada, error: gagalAkun } = await a.from("pengguna").select("user_id").eq("peran", "anggota").eq("no_staff", n).maybeSingle();
      if (gagalKar || gagalAkun) return NextResponse.json({ error: "Data belum dapat diperiksa. Coba lagi nanti." }, { status: 503 });
      const nikOk = !!(kar && digit(kar.nik).length >= 8 && digit(kar.nik) === digit(b.nik));
      const lahirOk = !!(kar && kar.lahir && String(kar.lahir).slice(0, 10) === String(b.lahir).slice(0, 10));
      if (!nikOk || !lahirOk) {
        await catatGagal(a, [kNo, kIp]);
        return NextResponse.json({ error: "Data tidak cocok. Periksa No. Staff, NIK KTP, dan tanggal lahir. Bila di data serikat masih kosong/salah, hubungi pengurus." }, { status: 400 });
      }
      if (!kar!.serikat) return NextResponse.json({ error: "No. Staff ini tidak tercatat sebagai anggota serikat. Hubungi pengurus." }, { status: 400 });
      if (b.tahap === "cek-login") return NextResponse.json({ terdaftar: !!ada }, { headers: { "Cache-Control": "no-store" } });
      if (!ada) return NextResponse.json({ error: "Akun belum aktif. Silakan aktivasi dulu dengan No. Staff + NIK." }, { status: 400 });

      const kode = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
      const kadaluarsa = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const { error: eUp } = await a.from("reset_kode").upsert({ no_staff: n, email, kode_hash: hashKode(kode, n), kadaluarsa, salah: 0, dibuat: new Date().toISOString() });
      if (eUp) throw eUp;
      await kirimEmail(email, "Kode reset kata sandi — SBTP-FSBI", emailKodeReset(kode));
      const tutup = email.replace(/^(.)(.*)(.@.*)$/, (_m, a1, mid, c) => a1 + "•".repeat(Math.min(mid.length, 5)) + c);
      return NextResponse.json({ ok: true, email: tutup });
    }

    // ---------- Tahap 2: verifikasi kode + ganti sandi ----------
    if (b.tahap === "ganti") {
      const password = String(b.password || "");
      if (password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
      if (password.length > 72) return NextResponse.json({ error: "Kata sandi terlalu panjang." }, { status: 400 });

      const { data: rk } = await a.from("reset_kode").select("kode_hash,kadaluarsa,salah").eq("no_staff", n).maybeSingle();
      if (!rk) return NextResponse.json({ error: "Belum ada permintaan kode untuk No. Staff ini. Mulai dari awal." }, { status: 400 });
      if (new Date(rk.kadaluarsa).getTime() < Date.now()) {
        await a.from("reset_kode").delete().eq("no_staff", n);
        return NextResponse.json({ error: "Kode kedaluwarsa. Minta kode baru." }, { status: 400 });
      }
      if (rk.salah >= 5) {
        await a.from("reset_kode").delete().eq("no_staff", n);
        return NextResponse.json({ error: "Kode salah terlalu sering. Minta kode baru." }, { status: 429 });
      }
      if (hashKode(String(b.kode || ""), n) !== rk.kode_hash) {
        await a.from("reset_kode").update({ salah: rk.salah + 1 }).eq("no_staff", n);
        await catatGagal(a, [kNo, kIp]);
        return NextResponse.json({ error: "Kode salah. Periksa lagi email Anda." }, { status: 400 });
      }

      const { data: ada } = await a.from("pengguna").select("user_id").eq("peran", "anggota").eq("no_staff", n).maybeSingle();
      if (!ada) return NextResponse.json({ error: "Akun tidak ditemukan. Silakan aktivasi dulu." }, { status: 400 });
      const { error } = await a.auth.admin.updateUserById(ada.user_id, { password });
      if (error) throw error;
      await a.from("reset_kode").delete().eq("no_staff", n);
      return NextResponse.json({ ok: true, email: emailAnggota(n) });
    }

    return NextResponse.json({ error: "Permintaan tidak dikenal." }, { status: 400 });
  } catch (e) {
    console.error("reset", e);
    const pesan = e instanceof Error && e.message.includes("GMAIL_") ? "Pengiriman email belum disetel. Hubungi pengurus." : "Gagal memproses. Coba lagi beberapa saat.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
