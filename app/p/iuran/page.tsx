"use client";

import { useCallback, useEffect, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { ambilPengaturan, semua, simpanPengaturan } from "@/lib/data";
import { kasRows, saldoKini, type Kas } from "@/lib/kas";
import { BLNF, csv, num, rp, tglS, unduh } from "@/lib/fmt";
import type { Iuran } from "@/lib/types";

export default function HalIuran() {
  const [kas, setKas] = useState<Kas>({});
  const [iur, setIur] = useState<Iuran[]>([]);
  const [harus, setHarus] = useState(0);
  const [nAng, setNAng] = useState(0);
  const [th, setTh] = useState(new Date().getFullYear());
  const [bln, setBln] = useState(new Date().getMonth());
  const [tx, setTx] = useState<number | null>(null);

  const muat = useCallback(async () => {
    const [k, i, h] = await Promise.all([
      ambilPengaturan<Kas>("kas", {}),
      semua<Iuran>("iuran"),
      semua<{ iuran: number }>("karyawan", "iuran,serikat,status").then((r) => (r as unknown as { iuran: number; serikat: boolean; status: string }[]).filter((x) => x.serikat && x.status === "AKTIF")),
    ]);
    setKas(k);
    setIur(i);
    setHarus(h.reduce((p, x) => p + (x.iuran || 0), 0));
    setNAng(h.length);
  }, []);
  useEffect(() => { muat().catch((e) => toast(e.message)); }, [muat]);

  const get = (m: number) => iur.find((r) => r.tahun === th && r.bulan === m);
  async function ubah(m: number, f: keyof Iuran, v: string) {
    const cur: Iuran = get(m) || { tahun: th, bulan: m, harus: null, terima: null, tgl: null, keluar: null, ket: null };
    const nv = f === "terima" || f === "keluar" ? (v.replace(/\D/g, "") === "" ? null : Number(v.replace(/\D/g, ""))) : v || null;
    const row = { ...cur, [f]: nv } as Iuran;
    if (f === "terima" && row.harus == null) row.harus = harus;
    const { error } = await sb().from("iuran").upsert(row, { onConflict: "tahun,bulan" });
    if (error) { toast("Gagal menyimpan: " + error.message); return; }
    setIur((L) => [...L.filter((r) => !(r.tahun === th && r.bulan === m)), row]);
  }
  async function simpanKas(k: Kas) {
    setKas(k);
    try { await simpanPengaturan("kas", k); toast("Saldo awal disimpan."); } catch (e) { toast((e as Error).message); }
  }
  function geser(d: number) {
    let m = bln + d, y = th;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    setBln(m); setTh(y);
  }

  const K = kasRows(th, kas, iur);
  const sk = saldoKini(kas, iur);
  const years = [...new Set([th, new Date().getFullYear(), ...iur.map((r) => r.tahun)])].sort();
  let tH = 0, tT = 0, tK = 0;
  BLNF.forEach((_, m) => { const r = get(m); if (r?.terima != null) { tH += r.harus ?? harus; tT += r.terima; } tK += r?.keluar || 0; });

  function eksporCsv() {
    unduh(`iuran-${th}.csv`, csv([["Bulan", "Seharusnya", "Sisa bulan lalu", "Iuran diterima", "Tanggal terima", "Selisih", "Pengeluaran", "Keterangan", "Saldo akhir"],
      ...BLNF.map((b, m) => { const r = get(m), h = r?.harus ?? harus, k = K[m]; return [b, h, k?.sisa ?? "", r?.terima ?? "", tglS(r?.tgl), r?.terima != null ? r.terima - h : "", r?.keluar ?? "", r?.ket ?? "", k?.saldo ?? ""]; })]), "text/csv");
  }

  return (
    <>
      <PBand judul={`Buku iuran ${th}`} sub="Potong gaji (check-off)" />
      <main className="page">
        <section className="card ink" style={{ gap: 4 }}>
          <div className="small" style={{ color: "#d9d2c9" }}>Saldo kas saat ini</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "#ffd400" }}>{sk == null ? "Belum diatur" : rp(sk)}</div>
          <div className="small" style={{ color: "#d9d2c9" }}>{nAng ? `${num(nAng)} anggota aktif × rata-rata ${rp(harus / nAng)} = ${rp(harus)} seharusnya diterima per bulan.` : "Unggah data karyawan agar iuran seharusnya terhitung."}</div>
        </section>

        <section className="card">
          <h2>Saldo awal kas</h2>
          <p className="hint">Diisi sekali saat mulai memakai buku ini.</p>
          <div className="two">
            <div className="fld"><label className="f" htmlFor="awal">Sisa kas sebelum mulai (Rp)</label><input id="awal" inputMode="numeric" defaultValue={kas.awal || ""} key={"a" + kas.awal} onBlur={(e) => simpanKas({ ...kas, awal: e.target.value.replace(/\D/g, "") })} /></div>
            <div className="fld"><label className="f" htmlFor="mulai">Mulai dicatat bulan</label><input id="mulai" type="month" defaultValue={kas.mulai || ""} key={"m" + kas.mulai} onChange={(e) => simpanKas({ ...kas, mulai: e.target.value })} /></div>
          </div>
        </section>

        <div className="tools">
          <select value={th} onChange={(e) => setTh(+e.target.value)} aria-label="Tahun" style={{ flex: "0 1 130px" }}>{years.map((y) => <option key={y}>{y}</option>)}</select>
          <button className="btn s" onClick={eksporCsv}><Ikon n="down" s={16} />CSV</button>
          <span className="hint">Total {th}: diterima {rp(tT)} · selisih {rp(tT - tH)} · keluar {rp(tK)}</span>
        </div>

        <div className="iuran-nav">
          <button className="navbtn" onClick={() => geser(-1)} aria-label="Bulan sebelumnya">‹</button>
          <div className="iuran-bln">{BLNF[bln]} {th}{bln === new Date().getMonth() && th === new Date().getFullYear() && <span className="kini">bulan ini</span>}</div>
          <button className="navbtn" onClick={() => geser(1)} aria-label="Bulan berikutnya">›</button>
        </div>
        <div onTouchStart={(e) => setTx(e.touches[0].clientX)} onTouchEnd={(e) => { if (tx != null) { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) geser(dx < 0 ? 1 : -1); } setTx(null); }}>
          {(() => {
            const m = bln, r = get(m), h = r?.harus ?? harus, k = K[m], sel = r?.terima != null ? r.terima - h : null;
            return (
              <section className="card" style={{ gap: 10 }}>
                <div className="row-h"><h3>{BLNF[m]} {th}</h3><b style={{ fontSize: 15 }}>{k ? rp(k.saldo) : "—"}</b></div>
                <div className="small mut">Seharusnya {rp(h)} · sisa bulan lalu {k ? rp(k.sisa) : "—"}{sel != null && <> · selisih <b style={{ color: sel < 0 ? "var(--red2)" : "var(--ok)" }}>{(sel > 0 ? "+" : "") + rp(sel)}</b></>}</div>
                <div className="two" key={th + "-" + m}>
                  <div className="fld"><label className="f" htmlFor={`t${m}`}>Iuran diterima</label><input id={`t${m}`} inputMode="numeric" defaultValue={r?.terima ?? ""} onBlur={(e) => e.target.value !== String(r?.terima ?? "") && ubah(m, "terima", e.target.value)} /></div>
                  <div className="fld"><label className="f" htmlFor={`d${m}`}>Tgl terima</label><input id={`d${m}`} type="date" defaultValue={r?.tgl || ""} onChange={(e) => ubah(m, "tgl", e.target.value)} /></div>
                  <div className="fld"><label className="f" htmlFor={`k${m}`}>Pengeluaran</label><input id={`k${m}`} inputMode="numeric" defaultValue={r?.keluar ?? ""} onBlur={(e) => e.target.value !== String(r?.keluar ?? "") && ubah(m, "keluar", e.target.value)} /></div>
                  <div className="fld"><label className="f" htmlFor={`c${m}`}>Keterangan</label><input id={`c${m}`} defaultValue={r?.ket || ""} placeholder="cth. cetak KTA" onBlur={(e) => e.target.value !== (r?.ket || "") && ubah(m, "ket", e.target.value)} /></div>
                </div>
              </section>
            );
          })()}
        </div>
        <p className="hint">Saldo akhir = sisa bulan lalu + iuran diterima − pengeluaran. Laporan keuangan untuk anggota diunggah sebagai PDF di menu Bacaan &amp; keuangan.</p>
      </main>
    </>
  );
}
