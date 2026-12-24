"use client";

import { KolomCari } from "@/components/KolomCari";
import Link from "next/link";
import { useState } from "react";
import { Ikon } from "./ui";
import s from "./KartuTools.module.css";

type Alat = {
  href: string; ikon: string; warna: string; judul: string; info: string; kategori?: string[];
};

const khusus: Record<string, string> = {
  scale: "M12 3v17M7 21h10M3 6h18M5 6l-4 9h8L5 6m14 0-4 9h8l-4-9M1 15q4 5 8 0m6 0q4 5 8 0",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  trend: "M3 13l6-6 4 4 8-8m-6 0h6v6M5 18v3m7-6v6m7-9v9",
  camera: "M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  table: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 9h18M3 15h18M10 9v12",
  external: "M5 19 19 5M6 5h13v13",
};

function Simbol({ nama }: { nama: string }) {
  return khusus[nama] ? (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={khusus[nama]} />
    </svg>
  ) : <Ikon n={nama} />;
}

export function JudulTools({ pengurus = false }) {
  return (
    <div className={s.banner}>
      <span>{pengurus && <Ikon n="lock" s={15} />}{pengurus ? "Khusus pengurus" : "Alat bantu buruh"}</span>
      <h1>{pengurus ? "Tools pengurus" : "Tools"}</h1>
      <Ikon n="gear" s={150} />
    </div>
  );
}

function Kartu({ a }: { a: Alat }) {
  const luar = a.href.startsWith("https://");
  const isi = (
    <>
      <span className={s.ikon} data-warna={a.warna}><Simbol nama={a.ikon} /></span>
      <span className={s.teks}><strong>{a.judul}</strong><span>{a.info}</span></span>
      <Simbol nama={luar ? "external" : "right"} />
    </>
  );
  // Generator Drive harus memuat dokumen baru agar CSP khususnya diterapkan.
  if (luar || a.href === "/tools/link-pdf") {
    return <a className={s.item} href={a.href} target={luar ? "_blank" : undefined} rel={luar ? "noopener noreferrer" : undefined}>{isi}</a>;
  }
  return <Link href={a.href} className={s.item}>{isi}</Link>;
}

export default function KartuTools({ alat, pengurus = false }: { alat: Alat[]; pengurus?: boolean }) {
  const [kata, cari] = useState("");
  const [kategori, pilih] = useState("Semua");
  const hasil = alat.filter(a =>
    (kategori === "Semua" || a.kategori?.includes(kategori)) &&
    [a.judul, a.info].join(" ").toLowerCase().includes(kata.trim().toLowerCase())
  );
  return (
    <>
      {!pengurus && (
        <div className={s.filter}>
          <div className={s.pilihan} role="group" aria-label="Kategori tools">
            {["Semua", "Upah & hak", "Dokumen", "Foto"].map(k =>
              <button key={k} type="button" aria-pressed={kategori === k} onClick={() => pilih(k)}>{k}</button>
            )}
          </div>
          <div className={s.cari}>
            <KolomCari label="Cari tools"><input enterKeyHint="search" type="search" aria-label="Cari tools" placeholder="Cari tools…" value={kata} onChange={e => cari(e.target.value)} /></KolomCari>
          </div>
        </div>
      )}
      <div className={pengurus ? s.admin : s.grid}>
        {hasil.map(a => <Kartu key={a.href} a={a} />)}
        {!hasil.length && <div className={s.kosong} role="status">Tools tidak ditemukan. <button type="button" onClick={() => { cari(""); pilih("Semua"); }}>Tampilkan semua</button></div>}
      </div>
    </>
  );
}
