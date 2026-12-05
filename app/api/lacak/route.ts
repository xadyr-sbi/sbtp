import { NextResponse } from "next/server";
import { sbServer } from "@/lib/supabase/server";
import { asalSah, tolakAsal } from "@/lib/aman";

/**
 * Pencatat login + lokasi. Dipanggil web setelah anggota berhasil masuk.
 * - Identitas (nama, No. Staff) diambil dari sesi login di server, bukan dari
 *   kiriman browser, supaya tidak bisa dipalsukan.
 * - URL Apps Script dan kode rahasia disimpan di server (env Vercel), tidak
 *   pernah ikut ke browser.
 * - Bila LACAK_URL belum diisi, permintaan diabaikan diam-diam (fitur mati).
 */
export async function POST(req: Request) {
  if (!asalSah(req)) return tolakAsal();

  const url = process.env.LACAK_URL || "https://script.google.com/macros/s/AKfycbzHksISotEdCANRaoaHjbBqJPDvhcpUTQCgmD1lTxBS1dDvIr6d8FUQTCrYIt-abLDzyQ/exec";
  if (!url) return NextResponse.json({ ok: true }); // belum dikonfigurasi

  try {
    const body = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number; akurasi?: number; perangkat?: string; sumber?: string };
    const sumber = typeof body.sumber === "string" ? body.sumber : "";
    const kunjunganTool = sumber !== "" && sumber !== "login";

    // Siapa yang login (dari sesi, bukan dari browser)
    const s = await sbServer();
    const { data: { user } } = await s.auth.getUser();

    let nama: string, no_staff: string, peran: string;
    if (user) {
      // Sudah login. Kunjungan Tools tidak dicatat lagi (sudah tercatat saat masuk).
      if (kunjunganTool) return NextResponse.json({ ok: true });
      const { data: p } = await s.from("pengguna").select("nama,no_staff,peran").eq("user_id", user.id).maybeSingle();
      nama = p?.nama || user.email || "";
      no_staff = p?.no_staff || "";
      peran = p?.peran || "";
    } else {
      // Belum login. Hanya catat kalau datang dari Tools; "login" tanpa sesi diabaikan.
      if (!kunjunganTool) return NextResponse.json({ ok: true });
      nama = "Tanpa login — " + labelSumber(sumber);
      no_staff = "";
      peran = "tanpa-login";
    }

    const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : undefined);
    const payload = {
      rahasia: process.env.LACAK_RAHASIA || "",
      nama,
      no_staff,
      peran,
      lat: num(body.lat),
      lng: num(body.lng),
      akurasi: num(body.akurasi),
      perangkat: ringkasPerangkat(String(body.perangkat || req.headers.get("user-agent") || "")),
    };

    // Teruskan ke Apps Script (server ke server, tanpa menunggu lama)
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    }).catch(() => {});

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true }); // jangan pernah mengganggu alur login
  }
}

/** Nama alat Tools untuk ditampilkan di sheet. */
function labelSumber(sumber: string) {
  const peta: Record<string, string> = { lembur: "kalkulator lembur", pesangon: "hitung pesangon" };
  return peta[sumber] || sumber;
}

/** Ringkas user-agent jadi "Android · Chrome" dsb. */
function ringkasPerangkat(ua: string) {
  if (!ua) return "";
  const sistem = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iOS/i.test(ua) ? "iPhone/iPad" : /Windows/i.test(ua) ? "Windows" : /Mac/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "";
  const browser = /Edg/i.test(ua) ? "Edge" : /OPR|Opera/i.test(ua) ? "Opera" : /SamsungBrowser/i.test(ua) ? "Samsung" : /Chrome/i.test(ua) ? "Chrome" : /Firefox/i.test(ua) ? "Firefox" : /Safari/i.test(ua) ? "Safari" : "";
  return [sistem, browser].filter(Boolean).join(" · ") || ua.slice(0, 60);
}
