import { NextResponse } from "next/server";
import { sbServer, sbAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Admin = ReturnType<typeof sbAdmin>;

// urutan papan. mode 'benar' = jumlah benar dulu, lalu poin (kecepatan), lalu selesai_at.
// selain itu ('cepat'/lama) = poin dulu, lalu selesai_at.
async function papan(a: Admin, kuisId: string, limit = 20, mode?: string | null) {
  let q = a.from("kuis_skor").select("user_id,nama,poin,benar").eq("kuis_id", kuisId);
  if (mode === "benar") q = q.order("benar", { ascending: false }).order("poin", { ascending: false }).order("selesai_at", { ascending: true });
  else q = q.order("poin", { ascending: false }).order("selesai_at", { ascending: true });
  const { data } = await q.limit(limit);
  return data || [];
}

// peringkat sebenarnya di antara SEMUA peserta, sesuai mode penilaian kuis.
async function hitungRank(a: Admin, kuisId: string, userId: string, mode?: string | null) {
  const { data: me } = await a.from("kuis_skor").select("poin,benar,selesai_at").eq("kuis_id", kuisId).eq("user_id", userId).maybeSingle();
  if (!me) return null;
  const tbl = () => a.from("kuis_skor").select("id", { count: "exact", head: true }).eq("kuis_id", kuisId);
  if (mode === "benar") {
    // lebih unggul: benar lebih banyak; atau benar sama tapi poin lebih tinggi; atau benar & poin sama tapi lebih dulu selesai
    const { count: c1 } = await tbl().gt("benar", me.benar);
    const { count: c2 } = await tbl().eq("benar", me.benar).gt("poin", me.poin);
    const { count: c3 } = await tbl().eq("benar", me.benar).eq("poin", me.poin).lt("selesai_at", me.selesai_at);
    return (c1 || 0) + (c2 || 0) + (c3 || 0) + 1;
  }
  const { count: unggul } = await tbl().gt("poin", me.poin);
  const { count: seri } = await tbl().eq("poin", me.poin).lt("selesai_at", me.selesai_at);
  return (unggul || 0) + (seri || 0) + 1;
}

export async function POST(req: Request) {
  try {
    const s = await sbServer();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return NextResponse.json({ error: "Harus masuk dulu." }, { status: 401 });

    const a = sbAdmin();
    const body = (await req.json()) as { tahap?: string; kuis_id?: string; jawaban?: { soal_id: string; pilih: number; ms: number }[] };

    async function kuisAktif(id?: string) {
      let q = a.from("kuis").select("id,judul,waktu_soal,mulai,aktif_sampai,hadiah1,hadiah2,hadiah3,aktif,nilai_mode");
      q = id ? q.eq("id", id) : q.eq("aktif", true).order("dibuat", { ascending: false }).limit(1);
      const { data } = await q;
      return data?.[0] as { id: string; judul: string; waktu_soal: number; mulai: string | null; aktif_sampai: string | null; hadiah1: string | null; hadiah2: string | null; hadiah3: string | null; aktif: boolean; nilai_mode: string | null } | undefined;
    }

    // ---------- main: ambil kuis + soal (tanpa jawaban) ----------
    if (body.tahap === "main") {
      const k = await kuisAktif(body.kuis_id);
      if (!k || !k.aktif) return NextResponse.json({ kosong: true });
      const now = Date.now();
      const belumMulai = !!(k.mulai && new Date(k.mulai).getTime() > now);
      const habis = !!(k.aktif_sampai && new Date(k.aktif_sampai).getTime() < now);
      const pp = await papan(a, k.id, 20, k.nilai_mode);
      const { count: pst } = await a.from("kuis_skor").select("id", { count: "exact", head: true }).eq("kuis_id", k.id);
      const peserta = pst || 0;
      // belum waktunya: kirim jadwal + jumlah soal (tanpa isi soal) untuk hitung mundur
      if (belumMulai) {
        const { count } = await a.from("kuis_soal").select("id", { count: "exact", head: true }).eq("kuis_id", k.id);
        return NextResponse.json({ kuis: k, belumMulai: true, jumlah: count || 0, peserta, papan: pp, uid: user.id });
      }
      const { data: skor } = await a.from("kuis_skor").select("poin,benar").eq("kuis_id", k.id).eq("user_id", user.id).maybeSingle();
      if (skor || habis) {
        const rank = skor ? await hitungRank(a, k.id, user.id, k.nilai_mode) : null;
        return NextResponse.json({ kuis: k, sudah: !!skor, skor: skor || null, rank, habis, peserta, papan: pp, uid: user.id });
      }
      const { data: soal } = await a.from("kuis_soal").select("id,urutan,pertanyaan,opsi").eq("kuis_id", k.id).order("urutan");
      if (!soal || !soal.length) return NextResponse.json({ kuis: k, belumAdaSoal: true, peserta, papan: pp, uid: user.id });
      // acak urutan soal (tiap anggota beda) + acak pilihan jawaban (huruf tak tetap).
      // tiap opsi membawa indeks aslinya (i) untuk penilaian, tanpa membocorkan kunci.
      const kocok = <T,>(arr: T[]) => { const x = [...arr]; for (let n = x.length - 1; n > 0; n--) { const j = Math.floor(Math.random() * (n + 1)); [x[n], x[j]] = [x[j], x[n]]; } return x; };
      const out = kocok(soal).map((s) => ({
        id: s.id, urutan: s.urutan, pertanyaan: s.pertanyaan,
        opsi: kocok((s.opsi as string[]).map((t, i) => ({ t, i }))),
      }));
      return NextResponse.json({ kuis: k, soal: out, peserta, papan: pp, uid: user.id });
    }

    // ---------- kirim: hitung skor di server ----------
    if (body.tahap === "kirim") {
      const k = await kuisAktif(body.kuis_id);
      if (!k) return NextResponse.json({ error: "Kuis tidak ditemukan." }, { status: 400 });
      const now = Date.now();
      if (k.mulai && new Date(k.mulai).getTime() > now) return NextResponse.json({ error: "Kuis belum dimulai." }, { status: 400 });
      if (k.aktif_sampai && new Date(k.aktif_sampai).getTime() < now) return NextResponse.json({ error: "Kuis sudah berakhir." }, { status: 400 });
      const { data: ada } = await a.from("kuis_skor").select("id").eq("kuis_id", k.id).eq("user_id", user.id).maybeSingle();
      if (ada) return NextResponse.json({ error: "Anda sudah mengikuti kuis ini." }, { status: 400 });

      const { data: soal } = await a.from("kuis_soal").select("id,jawaban").eq("kuis_id", k.id);
      const kunci = new Map((soal || []).map((x) => [x.id as string, x.jawaban as number]));
      const total = (k.waktu_soal || 20) * 1000;
      const jwb = Array.isArray(body.jawaban) ? body.jawaban : [];
      const dipakai = new Set<string>();
      let poin = 0, benar = 0;
      for (const j of jwb) {
        if (!j || dipakai.has(j.soal_id) || !kunci.has(j.soal_id)) continue;
        dipakai.add(j.soal_id);
        if (kunci.get(j.soal_id) === j.pilih) {
          benar++;
          const ms = Math.min(Math.max(Number(j.ms) || total, 0), total);
          poin += 100 + Math.round((100 * (total - ms)) / total);
        }
      }

      const { data: p } = await a.from("pengguna").select("nama,no_staff").eq("user_id", user.id).maybeSingle();
      let nama = p?.nama || "Anggota";
      const no_staff = p?.no_staff || null;
      if (no_staff) { const { data: kar } = await a.from("karyawan").select("nama").eq("no_staff", no_staff).maybeSingle(); if (kar?.nama) nama = kar.nama; }

      const { error } = await a.from("kuis_skor").insert({ kuis_id: k.id, user_id: user.id, no_staff, nama, poin, benar });
      if (error) {
        if (String(error.code) === "23505") return NextResponse.json({ error: "Anda sudah mengikuti kuis ini." }, { status: 400 });
        throw error;
      }
      const pp = await papan(a, k.id, 20, k.nilai_mode);
      const rank = await hitungRank(a, k.id, user.id, k.nilai_mode);
      const { count: pst } = await a.from("kuis_skor").select("id", { count: "exact", head: true }).eq("kuis_id", k.id);
      return NextResponse.json({ ok: true, poin, benar, rank, peserta: pst || 0, papan: pp, uid: user.id });
    }

    return NextResponse.json({ error: "Permintaan tidak dikenal." }, { status: 400 });
  } catch (e) {
    console.error("kuis", e);
    return NextResponse.json({ error: "Gagal memproses kuis. Coba lagi." }, { status: 500 });
  }
}
