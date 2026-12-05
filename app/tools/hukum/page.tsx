"use client";

import { useEffect, useMemo, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";
import { Memuat } from "@/components/Loading";
import {
  DAFTAR_UU, UU_BY_ID, cariPasal, istilahCari, ringkasUntuk,
  LANGKAH_SERIKAT, LANGKAH_TANPA_SERIKAT, type Pasal,
} from "@/lib/hukum";

const CHIP = [
  "PHK", "Pesangon", "Upah", "Lembur", "THR", "Cuti", "Cuti hamil", "Cuti haid",
  "Kontrak PKWT", "Jam kerja", "Mogok", "Demo", "Serikat", "K3",
  "BPJS", "Upah minimum", "Libur", "Pekerja perempuan", "Pekerja anak", "Alih daya",
  "Magang", "Mutasi", "Diskriminasi", "Intimidasi", "Perselisihan",
];

function sorot(teks: string, terms: string[]) {
  const esc = teks.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
  const uniq = [...new Set(terms)].filter((t) => t.length >= 3).sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!uniq.length) return esc;
  return esc.replace(new RegExp("(" + uniq.join("|") + ")", "gi"), "<mark>$1</mark>");
}

export default function Hukum() {
  const [data, setData] = useState<Pasal[] | null>(null);
  const [gagal, setGagal] = useState(false);
  const [q, setQ] = useState("");
  const [fUU, setFUU] = useState("");                     // saringan per-UU ("" = semua)
  const [buka, setBuka] = useState(false);
  const [semuaChip, setSemuaChip] = useState(false);
  const [jalur, setJalur] = useState<"serikat" | "tanpa">("serikat");

  useEffect(() => {
    Promise.all(
      DAFTAR_UU.map((u) =>
        fetch(u.data).then((r) => r.json())
          .then((arr: Pasal[]) => arr.map((p) => ({ ...p, uu: u.id })))
          .catch(() => [] as Pasal[])
      )
    ).then((all) => setData(all.flat())).catch(() => setGagal(true));
  }, []);

  const byNo = useMemo(() => {
    const m = new Map<string, Pasal>();
    (data || []).forEach((p) => m.set(p.uu + ":" + p.no, p));
    return m;
  }, [data]);

  const terms = useMemo(() => istilahCari(q), [q]);
  const ringkas = useMemo(() => (q.trim() ? ringkasUntuk(q) : null), [q]);
  const hasilSemua = useMemo(() => (data && q.trim() ? cariPasal(q, data) : []), [data, q]);
  const hasil = useMemo(() => (fUU ? hasilSemua.filter((h) => h.p.uu === fUU) : hasilSemua), [hasilSemua, fUU]);

  return (
    <>
      <Band kanan={<span />}>
        <div className="hero">
          <div className="slogan">Referensi hukum</div>
          <h1>Hukum Ketenagakerjaan</h1>
          <p>Cari hak Anda di UU ketenagakerjaan. Ketik kata sehari-hari pun bisa — mis. &ldquo;demo&rdquo;, &ldquo;dipecat&rdquo;, &ldquo;gaji telat&rdquo;.</p>
        </div>
      </Band>

      <main className="page" style={{ maxWidth: 760 }}>
        <div className="hk-cari">
          <Ikon n="cari" s={20} />
          <input
            autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Ketik masalah atau kata kunci…" inputMode="search" aria-label="Cari pasal"
          />
          {q && <button className="hk-x" onClick={() => setQ("")} aria-label="Hapus">×</button>}
        </div>
        <div className="hk-chips">
          {(semuaChip ? CHIP : CHIP.slice(0, 14)).map((c) => (
            <button key={c} className="hk-chip" onClick={() => setQ(c)}>{c}</button>
          ))}
          <button className="hk-chip hk-chipmore" onClick={() => setSemuaChip(!semuaChip)}>
            {semuaChip ? "− sembunyikan" : `+ ${CHIP.length - 14} lainnya`}
          </button>
        </div>

        {/* Langkah penyelesaian */}
        <div className="hk-langkah">
          <button className="hk-lhead" onClick={() => setBuka(!buka)} aria-expanded={buka}>
            <b>⚖️ Cara menyelesaikan masalah</b>
            <span>{buka ? "Tutup" : "Buka"}</span>
          </button>
          {buka && (
            <div className="hk-lbody">
              <div className="hk-seg">
                <button className={jalur === "serikat" ? "on" : ""} onClick={() => setJalur("serikat")}>Ada serikat (seperti di PT GWI)</button>
                <button className={jalur === "tanpa" ? "on" : ""} onClick={() => setJalur("tanpa")}>Belum ada serikat</button>
              </div>
              <ol className="hk-steps">
                {(jalur === "serikat" ? LANGKAH_SERIKAT : LANGKAH_TANPA_SERIKAT).map((l) => (
                  <li key={l.judul}><b>{l.judul}</b><span>{l.isi}</span></li>
                ))}
              </ol>
              <p className="hk-kontak">Butuh bantuan? WhatsApp pengurus <b>0816&nbsp;521&nbsp;965</b> · email <b>sbtp.fsbi@gmail.com</b></p>
            </div>
          )}
        </div>

        {gagal && <p className="err">Gagal memuat data hukum. Coba muat ulang halaman.</p>}
        {!data && !gagal && <Memuat />}

        {/* Ringkasan topik */}
        {data && q.trim() && ringkas && (
          <div className="hk-rangkum">
            <div className="hk-rtag">RINGKASAN</div>
            <b>{ringkas.judul}</b>
            <p>{ringkas.isi}</p>
            <span className="hk-rlihat">📖 Lihat {ringkas.lihat}</span>
          </div>
        )}

        {/* Saringan per-UU + info jumlah */}
        {data && q.trim() && (
          <>
            {hasilSemua.length > 0 && (
              <div className="hk-filter">
                <button className={fUU === "" ? "on" : ""} onClick={() => setFUU("")}>Semua ({hasilSemua.length})</button>
                {DAFTAR_UU.map((u) => {
                  const n = hasilSemua.filter((h) => h.p.uu === u.id).length;
                  return n ? <button key={u.id} className={fUU === u.id ? "on" : ""} onClick={() => setFUU(u.id)}>{u.singkat} ({n})</button> : null;
                })}
              </div>
            )}
            <p className="hk-info">{hasil.length ? `${hasil.length} pasal ditemukan` : "Tidak ada pasal yang cocok. Coba kata lain, mis. upah, PHK, serikat."}</p>
          </>
        )}

        <div className="hk-hasil">
          {hasil.map(({ p }) => (
            <article key={p.uu + ":" + p.no} className="hk-pasal">
              <div className="hk-phead">
                <b>Pasal {p.no}</b>
                <span><em className="hk-uu">{UU_BY_ID[p.uu]?.singkat}</em> · BAB {p.bab} · {p.babJudul}</span>
              </div>
              <div className="hk-teks" dangerouslySetInnerHTML={{ __html: sorot(p.teks, terms) }} />

              {p.sanksi && p.sanksi.length > 0 && (
                <div className="hk-sanksi">
                  <b>⚠️ Sanksi pelanggaran</b>
                  {p.sanksi.map((s) => {
                    const ps = byNo.get(p.uu + ":" + s);
                    return ps ? <div key={s}><i>Pasal {s}</i> {ps.teks}</div> : null;
                  })}
                </div>
              )}

              {p.penjelasan && (
                <details className="hk-penj">
                  <summary>Penjelasan resmi</summary>
                  <div dangerouslySetInnerHTML={{ __html: sorot(p.penjelasan, terms) }} />
                </details>
              )}
            </article>
          ))}
        </div>

        {data && !q.trim() && (
          <p className="hint" style={{ textAlign: "center", marginTop: 18 }}>
            Mulai mengetik untuk mencari, atau pilih kata di atas. Berisi {data.length} pasal dari {DAFTAR_UU.length} undang-undang.
          </p>
        )}

        <div className="hk-sumber">
          Teks diolah dari dokumen resmi masing-masing UU. Ini referensi cepat, bukan nasihat hukum — untuk rujukan resmi lihat dokumen aslinya:
          <ul>
            {DAFTAR_UU.map((u) => (
              <li key={u.id}><a href={u.resmi} target="_blank" rel="noopener noreferrer">{u.judul}</a> (berlaku {u.berlaku})</li>
            ))}
          </ul>
        </div>
      </main>
      <NavPublik />
    </>
  );
}
