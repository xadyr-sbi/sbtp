"use client";

import { fileUrl } from "@/lib/supabase/client";
import { tglID, ukuran } from "@/lib/fmt";
import type { Bacaan } from "@/lib/types";

export const linkBacaan = (b: Bacaan) => (b.file_path ? fileUrl(b.file_path) : b.url || "#");

export function DaftarBacaan({ L, onHapus }: { L: Bacaan[]; onHapus?: (b: Bacaan) => void }) {
  if (!L.length) return <p className="empty">Belum ada bacaan.</p>;
  return (
    <div className="list">
      {L.map((b) => {
        const isFile = !!(b.file_path || b.file_name);
        return (
          <div className="item" key={b.id} style={{ cursor: "default" }}>
            <a href={linkBacaan(b)} target="_blank" rel="noopener noreferrer" style={{ display: "flex", gap: 12, alignItems: "center", flex: 1, textDecoration: "none", color: "inherit", minWidth: 0 }}>
              <span className={"ico" + (isFile ? " r" : "")}>{b.kategori === "keuangan" ? "Rp" : isFile ? "PDF" : "LINK"}</span>
              <span className="tx">
                <b>{b.judul}</b>
                <small style={{ whiteSpace: "pre-wrap" }}>{b.rin || ""}</small>
                <small>{tglID(b.tgl)}{b.file_name ? ` · ${b.file_name}${b.file_size ? " (" + ukuran(b.file_size) + ")" : ""}` : ""}</small>
              </span>
            </a>
            {onHapus && <button className="btn s x" onClick={() => onHapus(b)}>Hapus</button>}
          </div>
        );
      })}
    </div>
  );
}
