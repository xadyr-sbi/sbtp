"use client";

import { KolomCari } from "@/components/KolomCari";
import { useEffect, useRef, useState } from "react";
import { Ikon } from "./ui";

export type OpsiCentang = { v: number; kode: string; l: string; kunci?: string };

/** Dropdown berisi kotak centang: bisa memilih beberapa sekaligus. */
export function DropCentang({ label, opsi, nilai, onChange, kosongTeks, semua }: {
  label: string;
  opsi: OpsiCentang[];
  nilai: number[];
  onChange: (v: number[]) => void;
  kosongTeks: string;
  semua?: boolean;
}) {
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!buka) return;
    const luar = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setBuka(false); };
    document.addEventListener("pointerdown", luar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", luar); document.removeEventListener("keydown", esc); };
  }, [buka]);

  const set = new Set(nilai);
  const aktif = opsi.filter((o) => !o.kunci);
  const dipilih = opsi.filter((o) => set.has(o.v) && !o.kunci);
  const cari = q.trim().toLowerCase();
  const tampil = cari ? opsi.filter((o) => (o.kode + " " + o.l).toLowerCase().includes(cari)) : opsi;
  const ubah = (v: number) => onChange(set.has(v) ? nilai.filter((x) => x !== v) : [...nilai, v].sort((a, b) => a - b));

  return (
    <div className="dc-wrap" ref={ref}>
      <span className="lbl-f">{label}</span>
      <button type="button" className={"dc-btn" + (buka ? " on" : "")} aria-expanded={buka} aria-haspopup="listbox" onClick={() => setBuka(!buka)}>
        <span className="dc-sel">
          {dipilih.length === 0 ? <span className="mut">{kosongTeks}</span>
            : dipilih.length <= 3 ? dipilih.map((o) => <i key={o.v}><b>{o.kode}</b> {o.l}</i>)
            : <><i><b>{dipilih[0].kode}</b> {dipilih[0].l}</i><i><b>{dipilih[1].kode}</b> {dipilih[1].l}</i><i>+{dipilih.length - 2} kolom</i></>}
        </span>
        <Ikon n="chev" s={20} />
      </button>
      {buka && (
        <div className="dc-panel" role="listbox" aria-multiselectable="true" aria-label={label}>
          {(opsi.length > 8 || semua) && (
            <div className="dc-atas">
              {opsi.length > 8 && <KolomCari label="Cari kolom" className="sisip"><input enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kolom…" aria-label="Cari kolom" /></KolomCari>}
              {semua && (
                <div className="btns">
                  <button type="button" className="btn s" onClick={() => onChange([...new Set([...nilai, ...aktif.map((o) => o.v)])].sort((a, b) => a - b))}>Pilih semua</button>
                  <button type="button" className="btn s" onClick={() => onChange(nilai.filter((v) => !aktif.some((o) => o.v === v)))}>Kosongkan</button>
                </div>
              )}
            </div>
          )}
          <div className="dc-list">
            {tampil.map((o) => (
              <label key={o.v} className={"dc-opt" + (o.kunci ? " dis" : set.has(o.v) ? " on" : "")}>
                <input type="checkbox" className="chk" checked={!o.kunci && set.has(o.v)} disabled={!!o.kunci} onChange={() => ubah(o.v)} />
                <span className="dc-kode">{o.kode}</span>
                <span className="dc-l">{o.l || <span className="mut">(tanpa judul)</span>}</span>
                {o.kunci && <span className="tag g">{o.kunci}</span>}
              </label>
            ))}
            {!tampil.length && <div className="empty">Tidak ada kolom “{q}”.</div>}
          </div>
          <div className="dc-bawah">
            <span className="small mut">{dipilih.length} dipilih</span>
            <button type="button" className="btn s p" onClick={() => setBuka(false)}>Selesai</button>
          </div>
        </div>
      )}
    </div>
  );
}
