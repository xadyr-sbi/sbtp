"use client";

import Link from "next/link";
import { fileUrl, sb } from "@/lib/supabase/client";
import { tglID, ukuran } from "@/lib/fmt";
import type { Bacaan } from "@/lib/types";
import { Ikon, toast } from "./ui";

export const privat = (b: Bacaan) => b.wadah === "keuangan" && !!b.file_path;
export const linkBacaan = (b: Bacaan) => (privat(b) ? "#" : b.file_path ? fileUrl(b.file_path) : b.url || "#");

/** Buka file laporan keuangan: link sementara (10 menit) dibuat saat diklik, hanya untuk yang login. */
async function bukaPrivat(e: React.MouseEvent, b: Bacaan) {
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
  return (
    <div className="list">
      {L.map((b) => {
        const isFile = !!(b.file_path || b.file_name);
        const kunci = privat(b);
        if (b.isi?.trim()) {
          return (
            <article key={b.id} className="item" style={{ cursor: "default", alignItems: "flex-start" }}>
              <div style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
                <details className="artikel-bacaan">
                  <summary style={{ cursor: "pointer", lineHeight: 1.5 }}>
                    <strong>{b.judul}</strong>
                    <span className="small mut" style={{ display: "block" }}>
                      {b.khusus && <><Ikon n="lock" s={13} /> Khusus anggota · </>}{tglID(b.tgl)}
                    </span>
                    {b.rin && <span style={{ display: "block", marginTop: 6, whiteSpace: "pre-wrap" }}>{b.rin}</span>}
                    <span className="small" style={{ display: "block", marginTop: 8, fontWeight: 700, color: "var(--red2)" }}>
                      <span className="buka-artikel">Baca selengkapnya</span>
                      <span className="tutup-artikel">Tutup bacaan</span>
                    </span>
                  </summary>
                  <div style={{ marginTop: 14, whiteSpace: "pre-wrap", lineHeight: 1.75, fontSize: 16 }}>{b.isi}</div>
                </details>
                {b.file_path && <a className="btn s" style={{ marginTop: 10 }} href={linkBacaan(b)}
                  onClick={kunci ? (e) => void bukaPrivat(e, b) : undefined} target="_blank" rel="noopener noreferrer">Buka lampiran</a>}
                {b.url && /^https?:\/\//i.test(b.url) && <a className="btn s" style={{ marginTop: 10 }} href={b.url} target="_blank" rel="noopener noreferrer">Buka tautan</a>}
              </div>
              {onHapus && <button className="btn s x" onClick={() => onHapus(b)}>Hapus</button>}
            </article>
          );
        }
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
