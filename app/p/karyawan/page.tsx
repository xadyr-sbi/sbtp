"use client";
import { RiwayatStaf } from "@/components/CatatanInternal";

import Link from "next/link";
import { downloadDriveUrl } from "@/app/tools/link-pdf/model";
import { Fragment, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, Sheet, toast, TombolSalin } from "@/components/ui";
import { Kerangka, Memuat } from "@/components/Loading";
import { sb } from "@/lib/supabase/client";
import { siapkanPdf, pdfKaryawan, unduhPdf } from "@/lib/pdf";
import { ambilKaryawan, lupakanKaryawan, useOrg } from "@/lib/data";
import { bacaKaryawan } from "@/lib/excel";
import { csv, num, tglID, tglS, today, unduh, waLink, jkPendek, resizeImage } from "@/lib/fmt";
import type { Karyawan } from "@/lib/types";

const PER = 50;
const bidangCari = {
  otomatis: "Otomatis",
  no_staff: "No. Staf",
  nama: "Nama",
  nik: "NIK",
  kpj: "KPJ",
  telp: "No. HP",
  hp: "No. keluarga",
};
type BidangCari = keyof typeof bidangCari;

function rincian(det: Karyawan) {
  return ([
    ["Pekerjaan", [["Departemen", det.dept], ["Posisi", det.posisi], ["Tanggal masuk", tglID(det.masuk)], ["Status kerja", det.status]]],
    ["Data diri", [["Jenis kelamin", det.jk], ["Status kawin", det.kawin], ["Tanggal lahir", tglID(det.lahir)], ["NIK KTP", det.nik], ["No. KPJ", det.kpj], ["Alamat", det.alamat]]],
    ["Kontak", [["No. telp", det.telp], ["No. keluarga", det.hp]]],
  ] as [string, [string, string | null][]][]);
}

function Isi() {
  const { org } = useOrg();
  const [membuatPdf, setMembuatPdf] = useState(false);

  async function unduhKaryawan(k: Karyawan) {
    if (membuatPdf) return;
    setMembuatPdf(true);
    try {
      await siapkanPdf();
      const doc = pdfKaryawan(org, [
        ["Identitas", [["Nama", k.nama], ["No. staf", k.no_staff], ["Keanggotaan", k.serikat ? "Anggota FSBI" : "Non anggota"]]],
        ...rincian(k),
      ]);
      unduhPdf(doc, "Data-Karyawan-" + k.no_staff.replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf");
    } catch {
      toast("PDF gagal dibuat. Periksa koneksi dan coba lagi.");
    } finally {
      setMembuatPdf(false);
    }
  }

  const sp = useSearchParams();
  const [L, setL] = useState<Karyawan[] | null>(null);
  const [q, setQ] = useState(sp.get("q") || "");
  const [bidang, setBidang] = useState<BidangCari>("otomatis");
  const [fSer, setFSer] = useState("");
  const [fKer, setFKer] = useState("AKTIF");
  const [fDep, setFDep] = useState("");
  const [pg, setPg] = useState(0);
  const [imp, setImp] = useState("");
  const [drag, setDrag] = useState(false);
  const [det, setDet] = useState<Karyawan | null>(null);
  const bpjsUrl = downloadDriveUrl(det?.bpjs_tk_url);
  const [foto, setFoto] = useState("");
  const [nKel, setNKel] = useState(0);

  const muat = useCallback(async (force = false) => {
    try { setL(await ambilKaryawan(force)); } catch (e) { toast("Gagal memuat: " + (e as Error).message); setL([]); }
  }, []);
  useEffect(() => { muat(); }, [muat]);

  const depts = useMemo(() => [...new Set((L || []).map((k) => k.dept).filter(Boolean))].sort() as string[], [L]);
  const F = useMemo(() => {
    const s = q.toLowerCase().trim();
    const kolom = bidang === "otomatis" ? (/^\d+$/.test(s) ? "no_staff" : "nama") : bidang;
    return (L || []).filter((k) =>
      (!fSer || (fSer === "A" ? k.serikat : !k.serikat)) && (!fKer || (fKer === "NO" ? k.status !== "AKTIF" : k.status === fKer)) && (!fDep || k.dept === fDep) &&
      (!s || (kolom === "no_staff" ? k.no_staff.startsWith(s) : k[kolom]?.toLowerCase().includes(s))));
  }, [L, q, bidang, fSer, fKer, fDep]);
  const pages = Math.max(1, Math.ceil(F.length / PER));
  const page = Math.min(pg, pages - 1);
  const ang = F.filter((k) => k.serikat).length;

  async function impor(file?: File) {
    if (!file) return;
    setImp("Membaca " + file.name + "…");
    try {
      const { rows } = await bacaKaryawan(file);
      if (!rows.length) throw new Error("Tidak ada baris data.");
      const now = new Date().toISOString();
      for (let i = 0; i < rows.length; i += 500) {
        setImp(`Menyimpan ${num(Math.min(i + 500, rows.length))} dari ${num(rows.length)}…`);
        const { error } = await sb().from("karyawan").upsert(rows.slice(i, i + 500).map((r) => ({ ...r, updated_at: now })), { onConflict: "no_staff" });
        if (error?.message.includes("bpjs_tk_url")) throw new Error("Jalankan Pengaturan → Perbarui database sebelum mengimpor file BPJS TK.");
        if (error) throw error;
      }
      await sb().from("pengaturan").upsert({ k: "impor", v: { file: file.name, waktu: now, jumlah: rows.length } }, { onConflict: "k" });
      lupakanKaryawan();
      await muat(true);
      setImp(`${file.name} · ${num(rows.length)} karyawan dimuat ${tglID(today())}. ${"bpjs_tk_url" in rows[0] ? num(rows.filter(r => r.bpjs_tk_url).length) + " tautan BPJS TK." : "Tautan BPJS TK tidak diubah."} Keluhan, foto, dan iuran tetap aman.`);
      toast(num(rows.length) + " karyawan disimpan.");
    } catch (e) {
      setImp("Gagal: " + (e as Error).message);
    }
  }

  async function buka(k: Karyawan) {
    setDet(k);
    setFoto("");
    const [f, c] = await Promise.all([
      sb().from("foto").select("data").eq("no_staff", k.no_staff).maybeSingle(),
      sb().from("keluhan").select("id", { count: "exact", head: true }).eq("no_staff", k.no_staff),
    ]);
    setFoto((f.data?.data as string) || "");
    setNKel(c.count || 0);
  }

  async function unggahFoto(file?: File) {
    if (!file || !det) return;
    try {
      const data = await resizeImage(file, 300, 400);
      const { error } = await sb().from("foto").upsert({ no_staff: det.no_staff, data, updated_at: new Date().toISOString() }, { onConflict: "no_staff" });
      if (error) throw error;
      setFoto(data);
      toast("Foto disimpan.");
    } catch (e) { toast("Foto gagal disimpan: " + (e as Error).message); }
  }

  function eksporCsv() {
    unduh("karyawan-" + today() + ".csv", csv([
      ["No. Staff", "Nama", "Departemen", "Jenis Kelamin", "Status Kawin", "Status Serikat", "Iuran", "Tgl Lahir", "NIK KTP", "No. KPJ", "Tgl Masuk", "Posisi", "Status Kerja", "Alamat", "No. Telp", "No. Keluarga"],
      ...F.map((k) => [k.no_staff, k.nama, k.dept, k.jk, k.kawin, k.serikat ? "ANGGOTA" : "NON ANGGOTA", k.iuran, tglS(k.lahir), "'" + (k.nik || ""), "'" + (k.kpj || ""), tglS(k.masuk), k.posisi, k.status, k.alamat, k.telp, k.hp]),
    ]), "text/csv");
  }

  return (
    <main className="page">
      <div className={"drop" + (drag ? " on" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); impor(e.dataTransfer.files[0]); }}>
        <div style={{ flex: "1 1 220px" }} className="small"><b>Data Excel karyawan</b><br />{imp && /^(Membaca|Menyimpan)/.test(imp) ? <Memuat teks={imp} /> : null}<span className="mut">{imp && /^(Membaca|Menyimpan)/.test(imp) ? "" : imp || "File ALL EMPLOYEE (.xlsm/.xlsx), sheet ALLkaryawan. Kolom S (File BPJS TK) berisi link Drive sesuai nomor staf. Jika kolom ini digunakan, sel kosong menghapus tautan lama."}</span></div>
        <label className="btn p s" style={{ cursor: "pointer" }}><Ikon n="up" s={16} />Unggah / perbarui<input type="file" accept=".xlsx,.xlsm,.xls" hidden onChange={(e) => { impor(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>

      <section className="card">
        <div className="tools">
          <select value={bidang} onChange={(e) => { setBidang(e.target.value as BidangCari); setPg(0); }} aria-label="Cari berdasarkan">
            {Object.entries(bidangCari).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <input value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} placeholder={bidang === "otomatis" ? "No. staf atau nama…" : `Cari ${bidangCari[bidang]}…`} aria-label="Cari karyawan" />
          <select value={fSer} onChange={(e) => { setFSer(e.target.value); setPg(0); }} aria-label="Status serikat"><option value="">Semua status serikat</option><option value="A">ANGGOTA</option><option value="N">NON ANGGOTA</option></select>
          <select value={fKer} onChange={(e) => { setFKer(e.target.value); setPg(0); }} aria-label="Status kerja"><option value="AKTIF">Kerja: AKTIF</option><option value="NO">Kerja: tidak aktif</option><option value="">Semua status kerja</option></select>
          <select value={fDep} onChange={(e) => { setFDep(e.target.value); setPg(0); }} aria-label="Departemen"><option value="">Semua departemen</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
          <button className="btn s" onClick={eksporCsv}><Ikon n="down" s={16} />CSV</button>
        </div>
        <p className="hint">{L === null ? "Memuat…" : `${num(F.length)} karyawan cocok · ${num(ang)} anggota · ${num(F.length - ang)} non anggota`}</p>
        {L === null && <Kerangka baris={6} />}
        {L && F.length > 0 && (
          <div className="only-lg scroll">
            <table className="t">
              <thead><tr><th>No. Staff</th><th>Nama</th><th>Departemen</th><th>Posisi</th><th>JK</th><th>Masuk</th><th>Status</th><th>Serikat</th></tr></thead>
              <tbody>
                {F.slice(page * PER, page * PER + PER).map((k) => (
                  <tr key={k.no_staff} className="click" onClick={() => buka(k)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && buka(k)}>
                    <td className="nw">{k.no_staff}</td>
                    <td><b>{k.nama}</b></td>
                    <td>{k.dept || "-"}</td>
                    <td>{k.posisi || "-"}</td>
                    <td>{jkPendek(k.jk) || "-"}</td>
                    <td className="nw">{tglS(k.masuk)}</td>
                    <td>{k.status || "-"}</td>
                    <td>{k.serikat ? <span className="tag ok">ANGGOTA</span> : <span className="tag">NON</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="rows only-hp">
          {F.slice(page * PER, page * PER + PER).map((k) => (
            <button key={k.no_staff} className="rowc" onClick={() => buka(k)}>
              <span className="av">{k.nama.slice(0, 1)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", fontSize: 14.5 }}>{k.nama}</b>
                <span className="small mut" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k.no_staff} · {k.dept || "-"} · {jkPendek(k.jk)}</span>
              </span>
              {k.serikat ? <span className="tag ok">ANGGOTA</span> : <span className="tag">NON</span>}
            </button>
          ))}
        </div>
        {L && !F.length && <p className="empty">{L.length ? "Tidak ada yang cocok." : "Belum ada data. Unggah file Excel di atas."}</p>}
        {pages > 1 && (
          <div className="pager">
            <button className="btn s" disabled={page <= 0} onClick={() => setPg(page - 1)}>‹ Sebelumnya</button>
            <span>Hal. {page + 1}/{pages}</span>
            <button className="btn s" disabled={page >= pages - 1} onClick={() => setPg(page + 1)}>Berikutnya ›</button>
          </div>
        )}
      </section>

      <Sheet lebar open={!!det} onClose={() => setDet(null)} title={det?.nama}>
        {det && (
          <>
            <div className="det-atas">
            <div className="profil-hd">
              <label className="foto-kecil" title="Ganti pas foto">
                {foto ? <img src={foto} alt="Pas foto" /> : <span>{det.nama.slice(0, 1)}</span>}
                <span className="ganti"><Ikon n="up" s={14} /></span>
                <input type="file" accept="image/*" hidden onChange={(e) => { unggahFoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span className="tag g">{det.no_staff}</span>
                  {det.serikat ? <span className="tag ok">Anggota FSBI</span> : <span className="tag">Non anggota</span>}
                  <span className={"tag " + (det.status === "AKTIF" ? "ok" : "g")}>{det.status || "-"}</span>
                </div>
                <p className="small" style={{ margin: "6px 0 0" }}>{det.posisi || "-"} · {det.dept || "-"}</p>
                <p className="hint" style={{ marginTop: 2 }}>{nKel ? `${nKel} keluhan tercatat` : "Belum ada keluhan tercatat"}</p>
              </div>
            </div>
            <div className="btns det-aksi">
              <Link className="btn p s" href={`/p/catatan?baru=${encodeURIComponent(det.no_staff)}`}><Ikon n="plus" s={16} />Catat Internal</Link>
              {waLink(det.telp) && <a className="btn wa s" href={waLink(det.telp)} target="_blank" rel="noopener"><Ikon n="wa" s={16} />WA</a>}
              {waLink(det.hp) && <a className="btn s" href={waLink(det.hp)} target="_blank" rel="noopener">WA keluarga</a>}
            </div>
            </div>
            <div className="det-grid">
            {rincian(det).map(([judul, isi], gi) => (
              <section key={judul} className={"dl-grup g" + gi}>
                <h3>{judul}</h3>
                <dl className="dl">
                  {isi.map(([x, y]) => {
                    const salin = (x === "NIK KTP" || x === "No. KPJ") && !!y;
                    return (
                      <Fragment key={x}>
                        <div className={"kv" + (x === "Alamat" ? " full" : "")}>
                          <dt>{x}</dt>
                          <dd className={salin || x === "No. keluarga" ? "kv-dd" : undefined}
                            style={x === "No. keluarga" ? { flexWrap: "nowrap", gap: 6 } : undefined}>
                            {y || "-"}
                            {salin && <TombolSalin teks={y as string} label={x} />}
                            {x === "No. keluarga" && (
                              <button type="button" className="btn p s" disabled={membuatPdf}
                                aria-label="Unduh PDF data karyawan" title="Unduh PDF data karyawan"
                                style={{ flexShrink: 0, minHeight: 34, padding: "0 7px", gap: 4, fontSize: 12 }}
                                onClick={() => unduhKaryawan(det)}>
                                <Ikon n="down" s={15} />{membuatPdf ? "…" : "PDF"}
                              </button>
                            )}
                          </dd>
                        </div>
                        {x === "No. KPJ" && (
                          <div className="kv">
                            <dt>File BPJS TK</dt>
                            <dd>{bpjsUrl ? (
                              <a className="btn p s" href={bpjsUrl} target="_blank" rel="noopener noreferrer"
                                aria-label="Download file BPJS TK"
                                style={{ minHeight: 34, padding: "0 7px", gap: 4, fontSize: 12 }}>
                                <Ikon n="down" s={15} />Download
                              </a>
                            ) : <span className="mut">Belum tersedia</span>}</dd>
                          </div>
                        )}
                      </Fragment>
                    );
                  })}
                </dl>
              </section>
            ))}
            </div>
            <RiwayatStaf key={det.no_staff} no={det.no_staff}/>
          </>
        )}
      </Sheet>
    </main>
  );
}

export default function HalKaryawan() {
  return (
    <>
      <PBand judul="Data karyawan" sub="Dari Excel ALL EMPLOYEE" />
      <Suspense><Isi /></Suspense>
    </>
  );
}
