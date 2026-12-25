"use client";

import { KartuBacaan } from "./KartuBacaan";
import Link from "next/link";
import { fileUrl, sb } from "@/lib/supabase/client";
import { tglID, ukuran } from "@/lib/fmt";
import type { Bacaan } from "@/lib/types";
import { Ikon, toast } from "./ui";

export const privat = (b: Bacaan) => b.wadah === "keuangan" && !!b.file_path;
export const linkBacaan = (b: Bacaan) => (privat(b) ? "#" : b.file_path ? fileUrl(b.file_path) : b.url || "#");

/** Buka file laporan keuangan: link sementara (10 menit) dibuat saat diklik, hanya untuk yang login. */
export async function bukaPrivat(e: React.MouseEvent, b: Bacaan) {
  e.preventDefault();
  const w = window.open("", "_blank");
  const { data, error } = await sb().storage.from("keuangan").createSignedUrl(b.file_path as string, 600);
  if (error || !data?.signedUrl) {
    w?.close();
    toast(/not found|object/i.test(error?.message || "") ? "File tidak ditemukan." : "Masuk dulu untuk membaca laporan keuangan.");
    return;
  }
  if (w) { w.opener = null; w.location.href = data.signedUrl; } else location.href = data.signedUrl;
}

export function DaftarBacaan({ L, onHapus, kosong }: { L: Bacaan[]; onHapus?: (b: Bacaan) => void; kosong?: string }) {
  if (!L.length) return <p className="empty">{kosong || "Belum ada bacaan."}</p>;
  if (L.some(b=>b.kategori==="bacaan") && L.some(b=>b.kategori==="keuangan"))
    return <>{L.map(b=><DaftarBacaan key={b.id} L={[b]} onHapus={onHapus}/>)}</>;
  if (L.every(b=>b.kategori==="bacaan")) return (
    <div className="rakBaca"><div className="gridBaca">
      {L.map(b=><KartuBacaan key={b.id} b={b} hapus={onHapus} href={linkBacaan(b)}
        buka={privat(b)?e=>void bukaPrivat(e,b):undefined}/>)}
    </div></div>
  );
  return (
    <div className="list">
      {L.map((b) => {
        const isFile = !!(b.file_path || b.file_name);
        const kunci = privat(b);
        return (
          <div className="item" key={b.id} style={{ cursor: "default" }}>
            <a href={linkBacaan(b)} onClick={kunci ? (e) => void bukaPrivat(e, b) : undefined} target="_blank" rel="noopener noreferrer" style={{ display: "flex", gap: 12, alignItems: "center", flex: 1, textDecoration: "none", color: "inherit", minWidth: 0 }}>
              <span className={"ico" + (isFile ? " r" : "")}>{b.kategori === "keuangan" ? "Rp" : isFile ? "PDF" : "LINK"}</span>
              <span className="tx">
                <b>{b.judul}</b>
                <small style={{ whiteSpace: "pre-wrap" }}>{b.rin || ""}</small>
                <small>{kunci && <><Ikon n="lock" s={12} /> Khusus yang login · </>}{tglID(b.tgl)}{b.file_name ? ` · ${b.file_name}${b.file_size ? " (" + ukuran(b.file_size) + ")" : ""}` : ""}</small>
              </span>
            </a>
            {onHapus && <button className="btn s x" onClick={() => onHapus(b)}>Hapus</button>}
          </div>
        );
      })}
    </div>
  );
}

/** Kartu terkunci untuk pengunjung yang belum login. */
export function KunciKeuangan({ ringkas }: { ringkas?: boolean }) {
  return (
    <div className={"kunci-keu" + (ringkas ? " ringkas" : "")}>
      <span className="kk-ico"><Ikon n="lock" s={ringkas ? 20 : 26} /></span>
      <div className="kk-tx">
        <b>Laporan keuangan khusus anggota &amp; pengurus</b>
        <span>Masuk dengan akun Anda untuk membacanya. Anggota yang belum punya akun bisa aktivasi dengan No. Staff dan NIK KTP.</span>
        <div className="btns">
          <Link className="btn p s" href="/masuk?ke=%2Fbacaan%3Fk%3Dkeuangan"><Ikon n="user" s={16} />Masuk</Link>
          {!ringkas && <Link className="btn s" href="/aktivasi">Aktivasi akun</Link>}
        </div>
      </div>
    </div>
  );
}
