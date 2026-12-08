import { NextResponse } from "next/server";
import { setVapidDetails, sendNotification } from "web-push";
import { sbAdmin } from "@/lib/supabase/server";
import { VAPID_PUBLIC, VAPID_SUBJECT } from "@/lib/push";

export const runtime = "nodejs";

type Sub = { endpoint: string; p256dh: string; auth: string };

// Dipanggil oleh Database Webhook Supabase saat ada baris baru di tabel "notifikasi".
// Mengirim notifikasi web (push) ke HP yang berlangganan sesuai tujuan (untuk).
export async function POST(req: Request) {
  const rahasia = process.env.PUSH_RAHASIA;
  if (!rahasia || req.headers.get("x-rahasia") !== rahasia) {
    return NextResponse.json({ ok: false, error: "ditolak" }, { status: 401 });
  }
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!priv) return NextResponse.json({ ok: false, error: "VAPID_PRIVATE_KEY belum diisi di Vercel" }, { status: 500 });

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const rec = (body.record as Record<string, unknown>) || body;
  const untuk = String(rec.untuk || "");
  if (!untuk) return NextResponse.json({ ok: true, dikirim: 0 });

  const a = sbAdmin();
  const kolom = "endpoint,p256dh,auth";
  let subs: Sub[] = [];
  if (untuk === "semua") {
    const { data } = await a.from("langganan_push").select(kolom);
    subs = (data as Sub[]) || [];
  } else if (untuk === "pengurus") {
    const { data: pg } = await a.from("pengguna").select("user_id").eq("peran", "pengurus");
    const ids = (pg || []).map((x: { user_id: string }) => x.user_id);
    if (ids.length) {
      const { data } = await a.from("langganan_push").select(kolom).in("user_id", ids);
      subs = (data as Sub[]) || [];
    }
  } else if (untuk.startsWith("anggota:")) {
    const no = untuk.slice("anggota:".length);
    const { data } = await a.from("langganan_push").select(kolom).eq("no_staff", no);
    subs = (data as Sub[]) || [];
  }
  if (!subs.length) return NextResponse.json({ ok: true, dikirim: 0 });

  setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, priv);
  const payload = JSON.stringify({
    title: String(rec.judul || "SBTP-FSBI"),
    body: String(rec.isi || ""),
    url: String(rec.tautan || "/anggota"),
    tag: rec.jenis ? String(rec.jenis) : undefined,
  });

  let kirim = 0;
  const mati: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        kirim++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) mati.push(s.endpoint);
      }
    })
  );
  if (mati.length) await a.from("langganan_push").delete().in("endpoint", mati);

  return NextResponse.json({ ok: true, dikirim: kirim, dibersihkan: mati.length });
}
