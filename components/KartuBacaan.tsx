"use client";
import Link from "next/link";
import { useState } from "react";
import type { Bacaan } from "@/lib/types";
import { fileUrl } from "@/lib/supabase/client";
import { tglID, ukuran } from "@/lib/fmt";
import { Ikon } from "./ui";
import "./Bacaan.css";

export const menit = (b: Bacaan) =>
  Math.max(1, Math.ceil((b.isi || "").trim().split(/\s+/).length / 200));
export function Sampul({ b, besar = false }: { b: Bacaan; besar?: boolean }) {
  const [rusak, setRusak] = useState("");
  const path =
    !b.khusus &&
    b.wadah !== "keuangan" &&
    (b.sampul || (b.file_type?.startsWith("image/") && b.file_path));
  const foto = path && path !== rusak && (
    <img
      src={fileUrl(path)}
      alt=""
      loading={besar ? "eager" : "lazy"}
      onError={() => setRusak(path)}
    />
  );
  if (besar) return foto ? <figure className="fotoutama">{foto}</figure> : null;
  return (
    <span className="sampulBaca" aria-hidden="true">
      {foto || (
        <Ikon n={b.isi ? "book" : b.file_path ? "doc" : "share"} s={36} />
      )}
    </span>
  );
}
export function KartuBacaan({
  b,
  hapus,
  buka,
  href,
}: {
  b: Bacaan;
  hapus?: (b: Bacaan) => void;
  buka?: (e: React.MouseEvent) => void;
  href: string;
}) {
  const artikel = !!b.isi?.trim();
  const jenis = artikel
    ? "Artikel"
    : b.file_type === "application/pdf"
      ? "PDF"
      : b.file_path
        ? "Dokumen"
        : "Tautan";
  const isi = (
    <>
      <Sampul b={b} />
      <span className="teksBaca">
        <small>
          <span className="jenis">
            {b.khusus && <Ikon n="lock" s={13} />}
            {b.khusus ? "Khusus anggota" : jenis}
          </span>
          {artikel && <span>{menit(b)} menit baca</span>}
        </small>
        <strong>{b.judul}</strong>
        <span className="cuplikan">
          {b.rin?.trim() ||
            b.isi?.slice(0, 220).replace(/[#*|]/g, "") ||
            b.file_name}
        </span>
        <small>
          {tglID(b.tgl)}
          {artikel && b.dibaca != null && (
            <span aria-label={b.dibaca + " kali dibaca"}>
              <Ikon n="eye" s={14} />
              {b.dibaca.toLocaleString("id-ID")}
            </span>
          )}
          {!artikel && !!b.file_size && ukuran(b.file_size)}
        </small>
      </span>
    </>
  );
  return (
    <article className="kartuBaca">
      {artikel ? (
        <Link href={"/bacaan/" + b.id}>{isi}</Link>
      ) : (
        <a href={href} onClick={buka} target="_blank" rel="noopener noreferrer">
          {isi}
        </a>
      )}
      {hapus && (
        <button className="btn s x" onClick={() => hapus(b)}>
          Hapus
        </button>
      )}
    </article>
  );
}
