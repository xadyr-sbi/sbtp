"use client";

import { useEffect, useMemo, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";
import { Memuat } from "@/components/Loading";
import {
  SUMBER, cariPasal, istilahCari, LANGKAH_SERIKAT, LANGKAH_TANPA_SERIKAT, type Pasal,
} from "@/lib/hukum";

const CHIP = ["PHK", "pesangon", "lembur", "upah", "cuti", "THR", "kontrak/PKWT", "mogok", "demo", "K3", "cuti hamil", "serikat"];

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
  const [buka, setBuka] = useState(false);               // panel langkah penyelesaian
  const [jalur, setJalur] = useState<"serikat" | "tanpa">("serikat");

  useEffect(() => {
    fetch(SUMBER.data).then((r) => r.json()).then(setData).catch(() => setGagal(true));
  }, []);

  const byNo = useMemo(() => {
    const m = new Map<number, Pasal>();
    (data || []).forEach((p) => m.set(p.no, p));
    return m;
  }, [data]);

  const terms = useMemo(() => istilahCari(q), [q]);
  const hasil = useMemo(() => (data && q.trim() ? cariPasal(q, data) : []), [data, q]);

  return (
    <>
      <Band kanan={<span />}>
        <div className="hero">
          <div className="slogan">Referensi hukum</div>
          <h1>Hukum Ketenagakerjaan</h1>
          <p>Cari hak Anda di {SUMBER.singkat}. Ketik kata sehari-hari pun bisa — mis. &ldquo;demo&rdquo;, &ldquo;dipecat&rdquo;, &ldquo;gaji telat&rdquo;.</p>
        </div>
      </Band>

      <main className="page" style={{ maxWidth: 760 }}>
        <div className="hk-cari">
          <Ikon n="cari" s={20} />
          <input
            autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Ketik masalah atau kata kunci…" inputMode="search"
            aria-label="Cari pasal"
          />
          {q && <button className="hk-x" onClick={() => setQ("")} aria-label="Hapus">×</button>}
        </div>
        <div className="hk-chips">
          {CHIP.map((c) => <button key={c} className="hk-chip" onClick={() => setQ(c)}>{c}</button>)}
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

        {/* Hasil */}
        {gagal && <p className="err">Gagal memuat data hukum. Coba muat ulang halaman.</p>}
        {!data && !gagal && <Memuat />}

        {data && q.trim() && (
          <p className="hk-info">{hasil.length ? `${hasil.length} pasal ditemukan` : "Tidak ada pasal yang cocok. Coba kata lain, mis. upah, PHK, cuti."}</p>
        )}

        <div className="hk-hasil">
          {hasil.map(({ p }) => (
            <article key={p.no} className="hk-pasal">
              <div className="hk-phead">
                <b>Pasal {p.no}</b>
                <span>BAB {p.bab} · {p.babJudul}</span>
              </div>
              <div className="hk-teks" dangerouslySetInnerHTML={{ __html: sorot(p.teks, terms) }} />

              {p.sanksi && p.sanksi.length > 0 && (
                <div className="hk-sanksi">
                  <b>⚠️ Sanksi pelanggaran</b>
                  {p.sanksi.map((s) => {
                    const ps = byNo.get(s);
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
            Mulai mengetik untuk mencari, atau pilih kata di atas. Berisi seluruh {data.length} pasal {SUMBER.singkat}.
          </p>
        )}

        <p className="hk-sumber">
          Teks diolah dari dokumen resmi <b>{SUMBER.judul}</b> (berlaku {SUMBER.berlaku}). Ini referensi cepat, bukan nasihat hukum; untuk rujukan resmi lihat{" "}
          <a href={SUMBER.resmi} target="_blank" rel="noopener noreferrer">dokumen di JDIH</a>.
        </p>
      </main>
      <NavPublik />
    </>
  );
}
