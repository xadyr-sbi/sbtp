// Cadangan & pemulihan data. Bisa membaca file cadangan dashboard lama (versi 2).
import { sb } from "./supabase/client";
import { DEF_ORG } from "./types";

const OLD_STORAGE = "https://lvfhbenxtuhrbzezrnbx.supabase.co/storage/v1/object/public/baca/";

async function semua(table: string, select = "*") {
  const out: Record<string, unknown>[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb().from(table).select(select).range(i, i + 999);
    if (error) throw error;
    out.push(...((data as unknown) as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function buatCadangan() {
  const [peng, keluhan, surat, iuran, bacaan, foto, cetak] = await Promise.all([
    semua("pengaturan"), semua("keluhan"), semua("surat"), semua("iuran"), semua("bacaan"), semua("foto"), semua("kta_cetak"),
  ]);
  const p = Object.fromEntries(peng.map((x) => [x.k, x.v]));
  return {
    versi: 3, dibuat: new Date().toISOString(), org: p.org, kas: p.kas,
    keluhan, surat, iuran, bacaan,
    foto: Object.fromEntries(foto.map((x) => [x.no_staff, x.data])),
    cetak: Object.fromEntries(cetak.map((x) => [x.no_staff, x.tgl])),
  };
}

type Lama = {
  versi?: number; set?: Record<string, string>; kel?: Record<string, string>[]; srt?: Record<string, string>[];
  iur?: Record<string, Record<string, Record<string, string>>>; kas?: { awal?: string; mulai?: string };
  foto?: Record<string, string>; cetak?: Record<string, string>;
  baca?: { judul: string; rin?: string; tgl?: string; url?: string; file?: { path: string; name: string; size: number; type: string } }[];
};

const n = (v: unknown) => (v === "" || v == null ? null : Number(String(v).replace(/\D/g, "")) || 0);

export function ringkasCadangan(d: Record<string, unknown>) {
  if (d.versi === 3) {
    const x = d as { keluhan?: unknown[]; surat?: unknown[]; bacaan?: unknown[]; foto?: object };
    return `${x.keluhan?.length || 0} keluhan, ${x.surat?.length || 0} surat, ${x.bacaan?.length || 0} bacaan, ${Object.keys(x.foto || {}).length} foto`;
  }
  const x = d as Lama;
  return `${x.kel?.length || 0} keluhan, ${x.srt?.length || 0} surat, ${x.baca?.length || 0} bacaan, ${Object.keys(x.foto || {}).length} foto (format dashboard lama)`;
}

export async function pulihkan(d: Record<string, unknown>) {
  const s = sb();
  const up = async (table: string, rows: Record<string, unknown>[], onConflict?: string) => {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await s.from(table).upsert(rows.slice(i, i + 200), onConflict ? { onConflict } : undefined);
      if (error) throw new Error(table + ": " + error.message);
    }
  };
  let org: unknown, kas: unknown, kel: Record<string, unknown>[] = [], srt: Record<string, unknown>[] = [], iur: Record<string, unknown>[] = [],
    baca: Record<string, unknown>[] = [], foto: Record<string, string> = {}, cetak: Record<string, string> = {};

  if (d.versi === 3) {
    const x = d as Record<string, never>;
    org = x.org; kas = x.kas; kel = x.keluhan || []; srt = x.surat || []; iur = x.iuran || []; baca = x.bacaan || []; foto = x.foto || {}; cetak = x.cetak || {};
  } else {
    const x = d as Lama;
    if (!x.set) throw new Error("File cadangan tidak dikenali.");
    org = { ...DEF_ORG, ...x.set };
    kas = x.kas || {};
    kel = (x.kel || []).map((k) => ({
      nomor: k.nomor, tgl: k.tgl, kat: k.kat || "Lainnya", status: k.status || "Baru", pic: k.pic, judul: k.judul || "(tanpa judul)",
      kro: k.kro, tun: k.tun, tl: k.tl, no_staff: k.no || null, nama: k.nama, dept: k.dept, posisi: k.posisi,
      serikat: k.serikat, telp: k.telp, selesai: k.selesai || null,
    }));
    srt = (x.srt || []).map((v) => ({ jenis: v.jenis, no: v.no, tgl: v.tgl || null, lamp: v.lamp, hal: v.hal, kpd: v.kpd, isi: v.isi, tem: v.tem }));
    for (const [y, Y] of Object.entries(x.iur || {}))
      for (const [m, r] of Object.entries(Y || {}))
        iur.push({ tahun: +y, bulan: +m, harus: n(r.harus), terima: n(r.terima), tgl: r.tgl || null, keluar: n(r.keluar), ket: r.ket ?? r.cat ?? null });
    baca = (x.baca || []).map((b) => ({
      kategori: "bacaan", judul: b.judul, rin: b.rin || null, tgl: b.tgl || undefined,
      url: b.url || (b.file ? OLD_STORAGE + encodeURIComponent(b.file.path) : null),
      file_name: b.file?.name || null, file_size: b.file?.size || null, file_type: b.file?.type || null,
    }));
    foto = x.foto || {};
    cetak = x.cetak || {};
  }

  if (org) await up("pengaturan", [{ k: "org", v: org }], "k");
  if (kas) await up("pengaturan", [{ k: "kas", v: kas }], "k");
  if (kel.length) { const { error } = await s.from("keluhan").insert(kel.map(({ id: _i, created_at: _c, updated_at: _u, ...r }) => r)); if (error) throw error; }
  if (srt.length) { const { error } = await s.from("surat").insert(srt.map(({ id: _i, created_at: _c, ...r }) => r)); if (error) throw error; }
  if (iur.length) await up("iuran", iur, "tahun,bulan");
  if (baca.length) { const { error } = await s.from("bacaan").insert(baca.map(({ id: _i, created_at: _c, ...r }) => r)); if (error) throw error; }
  const f = Object.entries(foto).map(([no_staff, data]) => ({ no_staff, data }));
  if (f.length) await up("foto", f, "no_staff");
  const c = Object.entries(cetak).map(([no_staff, tgl]) => ({ no_staff, tgl }));
  if (c.length) await up("kta_cetak", c, "no_staff");
}
