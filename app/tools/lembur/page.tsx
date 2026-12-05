"use client";

import { useEffect, useMemo, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon, Sheet, toast } from "@/components/ui";
import { Memuat } from "@/components/Loading";
import { InputRp, Seg, BalikAlat, simpanLokal, bacaLokal } from "@/components/Alat";
import { useAkun } from "@/components/Akun";
import { useOrg } from "@/lib/data";
import { rp, unduh } from "@/lib/fmt";
import { kirimPdf, pdfLembur, siapkanPdf, unduhPdf } from "@/lib/pdf";
import { catatKunjungan } from "@/lib/lacak";
import {
  BULAN, HARI, HARI3, LIBUR, SETELAN_AWAL, TAHUN_LIBUR, UPAH_ACUAN, batasJam, dasarUpah, hitungHari, isoD, jamTeks,
  jenisHari, periode, rapikanSetelan, senin, tglPanjang, tglPendek, upahSejam, type Catatan, type Jenis, type Setelan,
} from "@/lib/alat";

const KUNCI = "sbtp-lembur-v1";
type Simpanan = { s: Setelan; c: Record<string, Catatan> };
const NAMA_JENIS: Record<Jenis, string> = { kerja: "Hari kerja", libur: "Hari libur", pendek: "Libur di hari terpendek" };
const kali = (n: number) => String(n).replace(".", ",");

export default function KalenderLembur() {
  const [s, setS] = useState<Setelan>(SETELAN_AWAL);
  const [c, setC] = useState<Record<string, Catatan>>({});
  const [siap, setSiap] = useState(false);
  const [bln, setBln] = useState({ y: 2026, m: 0 });
  const [kini, setKini] = useState("");
  const [atur, setAtur] = useState(false);
  const [pilih, setPilih] = useState<string | null>(null);
  const [dj, setDj] = useState(0);
  const [dl, setDl] = useState<boolean | undefined>(undefined);
  const [dn, setDn] = useState("");
  const [yakin, setYakin] = useState(false);
  const [awal, setAwal] = useState(false);
  const { org } = useOrg();
  const akun = useAkun();

  useEffect(() => {
    const d = new Date();
    setKini(isoD(d));
    setBln({ y: d.getFullYear(), m: d.getMonth() });
    const x = bacaLokal<Simpanan>(KUNCI);
    const st = rapikanSetelan(x?.s);
    setS(st);
    if (x?.c) setC(x.c);
    setAwal(!st.pokok);
    setSiap(true);
    void siapkanPdf();
  }, []);
  useEffect(() => { catatKunjungan("lembur"); }, []);
  // isi nama otomatis untuk anggota yang login
  useEffect(() => {
    if (siap && akun?.nama && !s.nama) setS((x) => ({ ...x, nama: akun.no ? `${akun.nama} (${akun.no})` : akun.nama }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siap, akun]);
  useEffect(() => { if (siap) simpanLokal(KUNCI, { s, c }); }, [s, c, siap]);
  useEffect(() => setYakin(false), [bln]);

  const sejam = upahSejam(s);
  const { dasar, pakai75 } = dasarUpah(s);
  const hasil = (iso: string) => {
    const e = c[iso];
    const j = jenisHari(iso, s, e?.l);
    return { ...j, e, h: e?.j ? hitungHari(e.j, j.jenis, s.pola, sejam) : null };
  };

  const sel = useMemo(() => {
    const first = new Date(bln.y, bln.m, 1);
    const geser = first.getDay(); // kolom pertama: Minggu
    const akhir = new Date(bln.y, bln.m + 1, 0).getDate();
    const n = Math.ceil((geser + akhir) / 7) * 7;
    return Array.from({ length: n }, (_, i) => isoD(new Date(bln.y, bln.m, 1 - geser + i)));
  }, [bln]);

  const per = periode(bln.y, bln.m, s.tutup);
  const daftar = Object.keys(c)
    .filter((k) => k >= per.a && k <= per.b && c[k].j > 0)
    .sort()
    .map((k) => ({ iso: k, ...hasil(k) }));
  const total = daftar.reduce((x, d) => x + (d.h?.rp || 0), 0);
  const totJam = daftar.reduce((x, d) => x + (d.e?.j || 0), 0);
  const jamMinggu = (L: { iso: string; jenis: Jenis; j: number }[]) => {
    const m: Record<string, number> = {};
    for (const d of L) if (d.jenis === "kerja") m[senin(d.iso)] = (m[senin(d.iso)] || 0) + d.j;
    return m;
  };
  const semuaKerja = Object.keys(c).filter((k) => c[k].j > 0).map((k) => ({ iso: k, jenis: hasil(k).jenis, j: c[k].j }));
  const mingguLebih = Object.entries(jamMinggu(semuaKerja.filter((d) => d.iso >= per.a && d.iso <= per.b))).filter(([, v]) => v > 18);
  const mm = String(bln.m + 1).padStart(2, "0");
  const liburBulan = Object.keys(LIBUR).filter((k) => k.startsWith(`${bln.y}-${mm}`)).sort();
  const adaDataLibur = TAHUN_LIBUR.includes(bln.y);

  function pindah(n: number) {
    setBln((b) => { const d = new Date(b.y, b.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  }
  function buka(iso: string) {
    const e = c[iso];
    setDj(e?.j || 0); setDl(e?.l); setDn(e?.n || "");
    setPilih(iso);
  }
  function simpanHari(ev: React.FormEvent) {
    ev.preventDefault();
    if (!pilih) return;
    const auto = jenisHari(pilih, s).jenis !== "kerja";
    const l = dl === undefined || dl === auto ? undefined : dl;
    const iso = pilih;
    setC((prev) => {
      const n = { ...prev };
      if (dj > 0 || l !== undefined || dn.trim()) n[iso] = { j: dj, ...(l !== undefined ? { l } : {}), ...(dn.trim() ? { n: dn.trim() } : {}) };
      else delete n[iso];
      return n;
    });
    setPilih(null);
    toast(dj > 0 ? `Lembur ${tglPendek(iso)} tersimpan` : "Tersimpan");
  }
  function hapusHari() {
    const iso = pilih;
    setC((prev) => { const n = { ...prev }; if (iso) delete n[iso]; return n; });
    setPilih(null);
    toast("Catatan dihapus");
  }
  function kosongkan() {
    if (!yakin) { setYakin(true); return; }
    setC((prev) => { const n = { ...prev }; for (const d of daftar) delete n[d.iso]; return n; });
    setYakin(false);
    toast("Catatan periode ini dikosongkan");
  }

  const judulPeriode = `${BULAN[bln.m]} ${bln.y}`;
  const teksPeriode = s.tutup > 1 ? `${tglPendek(per.a)} ${per.a.slice(0, 4)} – ${tglPendek(per.b)} ${per.b.slice(0, 4)}` : judulPeriode;

  const namaPdf = `Rekap-lembur-${BULAN[bln.m]}-${bln.y}.pdf`;
  function buatPdf() {
    return pdfLembur({
      org, judul: judulPeriode, periode: teksPeriode, nama: s.nama.trim(), pola: s.pola, pokok: s.pokok, tmk: s.tmk,
      dasar, pakai75, sejam, totJam: jamTeks(totJam), total,
      baris: daftar.map((d) => ({ tgl: tglPanjang(d.iso), jenis: NAMA_JENIS[d.jenis], jam: jamTeks(d.e!.j), ctt: d.e?.n, rp: d.h!.rp })),
    });
  }
  function kirim() {
    try {
      const cara = kirimPdf(buatPdf(), namaPdf, `Rekap lembur ${judulPeriode}: ${jamTeks(totJam)} jam, ${rp(total)}`);
      if (cara === "unduh") toast("PDF terunduh. Lampirkan file itu di WhatsApp.");
    } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }
  function unduhRekap() {
    try { unduhPdf(buatPdf(), namaPdf); toast("PDF terunduh"); } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }
  function cadangan() {
    unduh(`lembur-sbtp-${isoD(new Date())}.json`, JSON.stringify({ s, c }), "application/json");
  }
  function pulihkan(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    f.text().then((t) => {
      try {
        const x = JSON.parse(t) as Simpanan;
        if (!x || typeof x !== "object" || !x.c) throw 0;
        setS({ ...SETELAN_AWAL, ...x.s }); setC(x.c);
        toast("Data lembur dipulihkan");
      } catch { toast("File cadangan tidak dikenali"); }
    });
  }

  const formSetelan = (selesai?: () => void) => (
    <div className="form">
      <div className="fld">
        <label className="f" htmlFor="upah">Upah pokok per bulan</label>
        <InputRp id="upah" value={s.pokok} onChange={(v) => setS({ ...s, pokok: v })} placeholder="cth. 2.553.221" />
        <div className="chips wrap" style={{ marginTop: 8 }}>
          {UPAH_ACUAN.map((u) => (
            <button key={u.l} type="button" className={"chip" + (s.pokok === u.v ? " on" : "")} onClick={() => setS({ ...s, pokok: u.v })}>{u.l}</button>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 6 }}>Lihat slip gaji. Tombol di atas mengisi UMK/UMSK Kab. Madiun.</p>
      </div>
      <div className="fld">
        <label className="f" htmlFor="tmk">Tunjangan masa kerja (tunjangan tetap) per bulan</label>
        <InputRp id="tmk" value={s.tmk} onChange={(v) => setS({ ...s, tmk: v })} placeholder="0 bila belum ada" />
        <p className="hint" style={{ marginTop: 6 }}>Dasar lembur = upah pokok + tunjangan masa kerja{s.pokok ? ` = ${rp(s.pokok + s.tmk)}` : ""}.</p>
      </div>
      <div className="fld">
        <label className="f" htmlFor="nama">Nama / No. Staff (opsional, tampil di PDF)</label>
        <input id="nama" value={s.nama} maxLength={60} onChange={(e) => setS({ ...s, nama: e.target.value })} placeholder="cth. Budi (100123)" />
      </div>
      <div className="fld">
        <span className="f lbl-f">Pola kerja</span>
        <Seg label="Pola kerja" value={s.pola} onChange={(p) => setS({ ...s, pola: p, libur: p === 5 ? [0, 6] : [0], pendek: 6 })} opsi={[{ v: 5, l: "5 hari · 8 jam" }, { v: 6, l: "6 hari · 7 jam" }]} />
      </div>
      <div className="fld">
        <span className="f lbl-f">Hari libur mingguan</span>
        <div className="chips">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <button key={d} type="button" aria-pressed={s.libur.includes(d)} className={"chip" + (s.libur.includes(d) ? " on" : "")}
              onClick={() => setS({ ...s, libur: s.libur.includes(d) ? s.libur.filter((x) => x !== d) : [...s.libur, d] })}>{HARI3[d]}</button>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 6 }}>Ubah bila libur Anda bukan Sabtu/Minggu, misalnya karyawan shift.</p>
      </div>
      <details className="lanjut">
        <summary>Pengaturan lanjutan</summary>
        <div className="form" style={{ marginTop: 12 }}>
          <div className="fld">
            <label className="f" htmlFor="tt">Tunjangan tidak tetap per bulan (opsional)</label>
            <InputRp id="tt" value={s.tidakTetap} onChange={(v) => setS({ ...s, tidakTetap: v })} />
            <p className="hint" style={{ marginTop: 6 }}>Jika upah pokok + tunjangan tetap kurang dari 75% total upah, dasar lembur memakai 75% total upah.</p>
          </div>
          {s.pola === 6 && (
            <div className="fld">
              <label className="f" htmlFor="pendek">Hari kerja terpendek (5 jam)</label>
              <select id="pendek" value={s.pendek} onChange={(e) => setS({ ...s, pendek: +e.target.value })}>
                {[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{HARI[d]}</option>)}
              </select>
            </div>
          )}
          <div className="fld">
            <label className="f" htmlFor="tutup">Periode lembur dimulai tanggal</label>
            <select id="tutup" value={s.tutup} onChange={(e) => setS({ ...s, tutup: +e.target.value })}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "1 — sebulan penuh" : `${n} — s.d. tanggal ${n - 1} bulan berikutnya`}</option>)}
            </select>
            <p className="hint" style={{ marginTop: 6 }}>Samakan dengan tanggal tutup buku lembur di slip gaji.</p>
          </div>
          <div>
            <span className="f lbl-f">Pindah HP</span>
            <div className="btns">
              <button type="button" className="btn s" onClick={cadangan}><Ikon n="down" s={16} />Unduh cadangan</button>
              <label className="btn s"><Ikon n="up" s={16} />Pulihkan<input type="file" accept=".json,application/json" hidden onChange={pulihkan} /></label>
            </div>
          </div>
        </div>
      </details>
      {selesai && <div className="btns"><button type="button" className="btn p full" onClick={selesai}>Selesai</button></div>}
    </div>
  );

  // isi pop-up tanggal
  const dInfo = pilih ? jenisHari(pilih, s, dl) : null;
  const dAuto = pilih ? jenisHari(pilih, s) : null;
  const dH = pilih && dInfo && dj > 0 ? hitungHari(dj, dInfo.jenis, s.pola, sejam) : null;
  const dLib = pilih ? LIBUR[pilih] : undefined;
  const dMinggu = pilih && dInfo?.jenis === "kerja"
    ? semuaKerja.filter((d) => d.iso !== pilih && senin(d.iso) === senin(pilih)).reduce((x, d) => x + (d.jenis === "kerja" ? d.j : 0), 0) + dj
    : 0;

  return (
    <>
      <Band>
        <div className="hero">
          <BalikAlat />
          <h1>Kalender lembur</h1>
          <p>Ketuk tanggal, isi jam lembur. Upah lembur sebulan dihitung otomatis.</p>
        </div>
      </Band>
      <main className="page">
        {!siap ? (
          <section className="card"><Memuat teks="Menyiapkan kalender…" /></section>
        ) : (
          <div className="lb-wrap">
            <div className="lb-main">
              {awal ? (
                <section className="card lb-awal">
                  <h2>Mulai: isi upah Anda</h2>
                  <p className="lead">Cukup sekali. Data tersimpan di HP ini saja, tidak dikirim ke mana pun.</p>
                  {formSetelan()}
                  <button className="btn p full" disabled={!s.pokok} onClick={() => { setAwal(false); toast("Siap. Ketuk tanggal untuk mencatat lembur"); }}>{s.pokok ? "Mulai catat lembur" : "Isi upah pokok dulu"}</button>
                </section>
              ) : (
                <section className="card lb-set">
                  <div>
                    <span className="hint">Upah sejam</span>
                    <b className="lb-sejam">{rp(sejam)}</b>
                    <span className="small mut">({rp(s.pokok)} + {rp(s.tmk)}) ÷ 173 · {s.pola} hari kerja{pakai75 ? " · aturan 75%" : ""}</span>
                  </div>
                  <button className="btn s" onClick={() => setAtur(true)}><Ikon n="gear" s={16} />Ubah</button>
                </section>
              )}

              <section className="card">
                <div className="kal-hd">
                  <button className="btn s" aria-label="Bulan sebelumnya" onClick={() => pindah(-1)}><Ikon n="left" s={18} /></button>
                  <h2>{judulPeriode}</h2>
                  <button className="btn s" aria-label="Bulan berikutnya" onClick={() => pindah(1)}><Ikon n="right" s={18} /></button>
                </div>
                {kini && !kini.startsWith(`${bln.y}-${mm}`) && (
                  <button className="chip" style={{ alignSelf: "center" }} onClick={() => { const d = new Date(); setBln({ y: d.getFullYear(), m: d.getMonth() }); }}>Kembali ke bulan ini</button>
                )}
                <div className="kal" role="grid" aria-label={`Kalender ${judulPeriode}`}>
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => <div key={d} className={"nh" + (d === 0 ? " mg" : "")} role="columnheader">{HARI3[d]}</div>)}
                  {sel.map((iso) => {
                    const r = hasil(iso);
                    const lb = LIBUR[iso];
                    const luar = !iso.startsWith(`${bln.y}-${mm}`);
                    const cls = ["hari", luar && "luar", r.jenis !== "kerja" && "lib", lb?.cb && r.jenis === "kerja" && "cb", iso === kini && "kini", r.e?.j && "ada"].filter(Boolean).join(" ");
                    return (
                      <button key={iso} className={cls} onClick={() => buka(iso)} aria-label={`${tglPanjang(iso)}${lb ? ", " + lb.n : ""}${r.e?.j ? `, lembur ${jamTeks(r.e.j)} jam` : ""}`}>
                        <span className="tg">{Number(iso.slice(8))}</span>
                        {lb && !luar && <span className="nm">{lb.n}</span>}
                        {r.e?.j ? <span className="jm">{jamTeks(r.e.j)} j</span> : null}
                        {r.h && !luar && <span className="rpk">{rp(r.h.rp)}</span>}
                        {r.e?.n && <span className="ctt" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
                <div className="legend">
                  <span><i style={{ background: "var(--soft)", outline: "1px solid var(--line)" }} />Libur</span>
                  <span><i className="lg-cb" />Cuti bersama</span>
                  <span><i style={{ background: "var(--red)" }} />Lembur hari kerja</span>
                  <span><i style={{ background: "var(--yel)" }} />Lembur hari libur</span>
                </div>
                {liburBulan.length > 0 && (
                  <ul className="lb-libur">
                    {liburBulan.map((k) => <li key={k} className={LIBUR[k].cb ? "cb" : ""}><b>{Number(k.slice(8))}</b> {LIBUR[k].n}</li>)}
                  </ul>
                )}
                {!adaDataLibur && <p className="hint">Tanggal merah tahun {bln.y} belum ada di kalender ini. Ketuk tanggalnya lalu pilih &quot;Hari libur&quot; bila perlu.</p>}
              </section>
            </div>

            <aside className="lb-side">
              <section className="card">
                <div className="row-h"><h2>Rekap {judulPeriode}</h2>{s.tutup > 1 && <span className="hint">{teksPeriode}</span>}</div>
                <div className="lb-total"><span>Perkiraan upah lembur</span><b>{rp(total)}</b></div>
                <div className="grid2">
                  <div className="stat"><b>{jamTeks(totJam)}</b><span>jam lembur</span></div>
                  <div className="stat"><b>{daftar.length}</b><span>hari lembur</span></div>
                </div>
                <div className="stat-baris"><span>Tunjangan masa kerja</span><b>{rp(s.tmk)}</b></div>
                {mingguLebih.map(([m, v]) => (
                  <div key={m} className="todo r"><span className="dot" style={{ background: "var(--red)" }} /><span className="small">Minggu mulai {tglPendek(m)}: lembur hari kerja {jamTeks(v)} jam, melebihi batas 18 jam seminggu.</span></div>
                ))}
                {daftar.length === 0 ? (
                  <p className="hint">Belum ada lembur di periode ini. Ketuk tanggal di kalender untuk mencatat.</p>
                ) : (
                  <div className="list">
                    {daftar.map((d) => (
                      <button key={d.iso} className="item" onClick={() => buka(d.iso)}>
                        <span className={"ico" + (d.jenis === "kerja" ? " r" : " y")}>{Number(d.iso.slice(8))}</span>
                        <span className="tx"><b>{tglPendek(d.iso)} · {jamTeks(d.e!.j)} jam</b><small>{NAMA_JENIS[d.jenis]}{d.e?.n ? ` · ${d.e.n}` : ""}</small></span>
                        <b className="lb-rp">{rp(d.h!.rp)}</b>
                      </button>
                    ))}
                  </div>
                )}
                {daftar.length > 0 && (
                  <div className="btns">
                    <button className="btn wa s" onClick={kirim}><Ikon n="wa" s={16} />Kirim PDF</button>
                    <button className="btn s" onClick={unduhRekap}><Ikon n="down" s={16} />Unduh PDF</button>
                    <button className={"btn s" + (yakin ? " p" : " x")} onClick={kosongkan}><Ikon n="trash" s={16} />{yakin ? "Yakin kosongkan?" : "Kosongkan"}</button>
                  </div>
                )}
              </section>

              <details className="card lanjut info">
                <summary>Cara hitung &amp; dasar hukum</summary>
                <ul className="small">
                  <li><b>Upah sejam</b> = 1/173 × upah sebulan (upah pokok + tunjangan masa kerja/tunjangan tetap).</li>
                  <li><b>Hari kerja:</b> jam pertama 1,5×, jam berikutnya 2× upah sejam. Paling lama 4 jam sehari dan 18 jam seminggu.</li>
                  <li><b>Hari libur, pola 5 hari:</b> jam 1–8 2×, jam ke-9 3×, jam 10–12 4×.</li>
                  <li><b>Hari libur, pola 6 hari:</b> jam 1–7 2×, jam ke-8 3×, jam 9–11 4×. Libur resmi yang jatuh di hari kerja terpendek: jam 1–5 2×, jam ke-6 3×, jam 7–9 4×.</li>
                  <li><b>Cuti bersama</b> dihitung hari kerja, kecuali perusahaan meliburkan. Ubah di tanggalnya bila perlu.</li>
                  <li>Dasar: UU No. 27 Tahun 2026 Pasal 115–116; tarif sama dengan PP No. 35 Tahun 2021 Pasal 31–32. Tanggal merah sesuai SKB 3 Menteri 2026 dan 2027.</li>
                  <li>Hasilnya perkiraan. Bila berbeda dengan slip gaji, laporkan ke pengurus lewat menu Keluhan.</li>
                </ul>
              </details>
            </aside>
          </div>
        )}
      </main>
      <NavPublik />

      <Sheet open={atur} onClose={() => setAtur(false)} title="Pengaturan upah">
        {formSetelan(() => setAtur(false))}
      </Sheet>

      <Sheet open={!!pilih} onClose={() => setPilih(null)} title={pilih ? tglPanjang(pilih) : ""}>
        {pilih && dInfo && dAuto && (
          <form className="form" onSubmit={simpanHari}>
            {dLib && <div className={"todo" + (dLib.cb ? "" : " r")}><span className="dot" style={{ background: dLib.cb ? "#d9822b" : "var(--red)" }} /><span className="small"><b>{dLib.n}</b>{dLib.cb ? " — cuti bersama" : " — libur nasional"}</span></div>}
            <div className="fld">
              <span className="f lbl-f">Dihitung sebagai</span>
              <Seg label="Jenis hari" value={dInfo.jenis === "kerja" ? "kerja" : "libur"} onChange={(v) => setDl(v === "libur")} opsi={[{ v: "kerja", l: "Hari kerja" }, { v: "libur", l: "Hari libur" }]} />
              <p className="hint" style={{ marginTop: 6 }}>{dInfo.otomatis ? `Otomatis: ${dAuto.ket.toLowerCase()}.` : `Diubah manual (otomatis: ${dAuto.ket.toLowerCase()}).`}{dInfo.jenis === "pendek" ? " Tarif hari kerja terpendek." : ""}</p>
            </div>
            <div className="fld">
              <label className="f" htmlFor="jam">Jam lembur</label>
              <div className="stepper">
                <button type="button" aria-label="Kurangi setengah jam" onClick={() => setDj((x) => Math.max(0, x - 0.5))}>−</button>
                <input id="jam" inputMode="decimal" value={jamTeks(dj)} onChange={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); setDj(isNaN(v) ? 0 : Math.min(16, Math.max(0, v))); }} onFocus={(e) => e.target.select()} />
                <button type="button" aria-label="Tambah setengah jam" onClick={() => setDj((x) => Math.min(16, x + 0.5))}>+</button>
              </div>
              <div className="chips" style={{ marginTop: 8 }}>
                {(dInfo.jenis === "kerja" ? [1, 2, 3, 4] : [2, 4, 5, 7, 8]).map((n) => <button key={n} type="button" className={"chip" + (dj === n ? " on" : "")} onClick={() => setDj(n)}>{n} jam</button>)}
              </div>
            </div>
            {dH && (
              <div className="rinci">
                {dH.baris.map((r) => (
                  <div key={r.label} className="rr"><span>{r.label} <small>({jamTeks(r.jam)} jam × {kali(r.k)})</small></span><b>{sejam ? rp(r.rp) : `${jamTeks(r.jam * r.k)}× upah sejam`}</b></div>
                ))}
                <div className="rr tot"><span>Upah lembur hari ini</span><b>{sejam ? rp(dH.rp) : `${jamTeks(dH.kali)}× upah sejam`}</b></div>
              </div>
            )}
            {!s.pokok && dj > 0 && <p className="hint">Isi upah dulu (tombol Ubah di atas kalender) agar keluar nominal rupiahnya.</p>}
            {dH?.lebih && (
              <div className="err">{dInfo.jenis === "kerja" ? "Melebihi batas 4 jam sehari. Tetap dihitung, tapi sebaiknya dilaporkan ke pengurus." : `Melebihi ${batasJam(dInfo.jenis, s.pola)} jam yang diatur tarifnya; jam selanjutnya dihitung 4×.`}</div>
            )}
            {dMinggu > 18 && <div className="err">Lembur hari kerja minggu ini jadi {jamTeks(dMinggu)} jam, melebihi batas 18 jam seminggu.</div>}
            <div className="fld">
              <label className="f" htmlFor="ctt">Catatan (opsional)</label>
              <input id="ctt" value={dn} maxLength={80} onChange={(e) => setDn(e.target.value)} placeholder="cth. shift 2, perintah SPV Budi" />
            </div>
            <div className="btns">
              <button className="btn p">Simpan</button>
              {c[pilih] && <button type="button" className="btn x" onClick={hapusHari}><Ikon n="trash" s={16} />Hapus</button>}
            </div>
          </form>
        )}
      </Sheet>
    </>
  );
}
