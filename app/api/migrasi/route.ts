import { NextResponse } from "next/server";
import { peranSaya, sbAdmin } from "@/lib/supabase/server";
import { MIGRASI } from "@/lib/migrasi";
import { asalSah, tolakAsal } from "@/lib/aman";

async function status() {
  const { data, error } = await sbAdmin().from("migrasi").select("nama");
  if (error) return { siap: false, belum: MIGRASI.map((m) => ({ nama: m.nama, ket: m.ket })), pesan: "Mesin pembaruan belum dipasang. Jalankan supabase/sekali.sql sekali di Supabase." };
  const ada = new Set((data || []).map((x) => x.nama));
  return { siap: true, belum: MIGRASI.filter((m) => !ada.has(m.nama)).map((m) => ({ nama: m.nama, ket: m.ket })), terpasang: ada.size };
}

export async function GET() {
  const { peran } = await peranSaya();
  if (peran !== "pengurus") return NextResponse.json({ error: "Khusus pengurus." }, { status: 403 });
  try { return NextResponse.json(await status()); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}

export async function POST(req: Request) {
  if (!asalSah(req)) return tolakAsal();
  const { peran } = await peranSaya();
  if (peran !== "pengurus") return NextResponse.json({ error: "Khusus pengurus." }, { status: 403 });
  try {
    const s = await status();
    if (!s.siap) return NextResponse.json({ error: s.pesan }, { status: 400 });
    const a = sbAdmin();
    for (const b of s.belum) {
      const m = MIGRASI.find((x) => x.nama === b.nama)!;
      const { error } = await a.rpc("jalankan_migrasi", { nama: m.nama, perintah: m.sql });
      if (error) return NextResponse.json({ error: `Gagal di ${m.nama}: ${error.message}` }, { status: 500 });
    }
    return NextResponse.json({ ok: true, dipasang: s.belum.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
