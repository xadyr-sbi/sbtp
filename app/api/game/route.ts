import { NextResponse } from "next/server";
import { sbServer, sbAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Admin = ReturnType<typeof sbAdmin>;

// papan peringkat: skor tertinggi dulu, lalu yang lebih dulu mencapainya
async function papan(a: Admin, limit = 20) {
  const { data } = await a.from("game_skor").select("user_id,nama,skor")
    .order("skor", { ascending: false }).order("diperbarui", { ascending: true }).limit(limit);
  return data || [];
}

// rekor + peringkat pemain di antara SEMUA pemain
async function rekorRank(a: Admin, userId: string) {
  const { data: me } = await a.from("game_skor").select("skor,diperbarui").eq("user_id", userId).maybeSingle();
  if (!me) return { rekor: 0, rank: null as number | null };
  const { count: unggul } = await a.from("game_skor").select("id", { count: "exact", head: true }).gt("skor", me.skor);
  const { count: seri } = await a.from("game_skor").select("id", { count: "exact", head: true }).eq("skor", me.skor).lt("diperbarui", me.diperbarui);
  return { rekor: me.skor, rank: (unggul || 0) + (seri || 0) + 1 };
}

export async function POST(req: Request) {
  try {
    const s = await sbServer();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return NextResponse.json({ error: "Harus masuk dulu." }, { status: 401 });

    const a = sbAdmin();
    const body = (await req.json()) as { tahap?: string; skor?: number };

    async function hasil(rekorBaru = false) {
      const [pp, rr, cnt] = await Promise.all([
        papan(a),
        rekorRank(a, user!.id),
        a.from("game_skor").select("id", { count: "exact", head: true }),
      ]);
      return NextResponse.json({
        ok: true, rekorBaru, papan: pp, rekor: rr.rekor, rank: rr.rank,
        pemain: cnt.count || 0, uid: user!.id,
      });
    }

    if (body.tahap === "skor") {
      const skor = Math.max(0, Math.min(99_999_999, Math.floor(Number(body.skor) || 0)));

      // identitas pemain (nama asli dari data karyawan jika ada)
      const { data: p } = await a.from("pengguna").select("nama,no_staff").eq("user_id", user.id).maybeSingle();
      let nama = p?.nama || "Anggota";
      const no_staff = p?.no_staff || null;
      if (no_staff) {
        const { data: kar } = await a.from("karyawan").select("nama").eq("no_staff", no_staff).maybeSingle();
        if (kar?.nama) nama = kar.nama;
      }

      // hanya simpan bila lebih tinggi dari rekor lama
      const { data: ada } = await a.from("game_skor").select("skor").eq("user_id", user.id).maybeSingle();
      const naik = !ada || skor > (ada.skor || 0);
      if (naik) {
        const { error } = await a.from("game_skor").upsert(
          { user_id: user.id, no_staff, nama, skor, diperbarui: new Date().toISOString() },
          { onConflict: "user_id" }
        );
        if (error) throw error;
      }
      return hasil(naik);
    }

    // default: ambil papan + rekor
    return hasil(false);
  } catch (e) {
    console.error("game", e);
    return NextResponse.json({ error: "Gagal memproses skor." }, { status: 500 });
  }
}
