"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { num, pct, tglID, lokal } from "@/lib/fmt";
import { Angka } from "@/components/Angka";
import type { Ringkasan } from "@/lib/types";
import { Bars } from "./ui";

export function useRingkasan() {
  const [d, setD] = useState<Ringkasan | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const muat = () => sb().rpc("ringkasan_publik").then(({ data, error }) => (error ? setErr(error.message) : setD(data as Ringkasan)));
    muat();
    // muat ulang saat sesi login dikenali, agar yang login mendapat data kepadatan
    const { data: sub } = sb().auth.onAuthStateChange(() => muat());
    return () => sub.subscription.unsubscribe();
  }, []);
  return { d, err };
}

export function judulRingkasan(d: Ringkasan | null) {
  if (!d) return "Memuat ringkasan…";
  if (!d.total) return "Ringkasan organisasi";
  return `${pct(d.ang, d.total)}% karyawan aktif sudah berserikat`;
}

export function KartuAngka({ d }: { d: Ringkasan }) {
  return (
    <section className="card lift kartu-ang">
      <div className="row-h small mut"><span>Anggota aktif</span><span><b style={{ color: "var(--ink)" }}>{num(d.ang)}</b> dari {num(d.total)}</span></div>
      <div className="prog"><i style={{ width: `${pct(d.ang, d.total)}%` }} /></div>
      <div className="grid2 grid4">
        <div className="stat"><b><Angka n={d.total} /></b><span>karyawan aktif</span></div>
        <div className="stat soft"><b><Angka n={d.ang} /></b><span>anggota serikat</span></div>
        <div className="stat"><b><Angka n={d.non} /></b><span>belum anggota</span></div>
        {d.kel_selesai === undefined ? (
          <div className="stat"><b><Angka n={d.kel_buka} /></b><span>keluhan belum selesai</span></div>
        ) : (
          <div className="stat kel3">
            <div className="k3">
              <span className="baru"><b><Angka n={d.kel_baru} /></b>Baru</span>
              <span className="proses"><b><Angka n={d.kel_proses} /></b>Proses</span>
              <span className="sel"><b><Angka n={d.kel_selesai} /></b>Selesai</span>
            </div>
            <span className="cap">status keluhan</span>
          </div>
        )}
      </div>
      <div className="small mut" style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <span>Anggota perempuan <b style={{ color: "var(--ink)" }}>{num(d.ang_p)}</b></span>
        <span>laki-laki <b style={{ color: "var(--ink)" }}>{num(d.ang_l)}</b></span>
        {d.diperbarui && <span>· data per {tglID(lokal(d.diperbarui))}</span>}
      </div>
    </section>
  );
}

export function KartuDept({ d, semua, onSemua }: { d: Ringkasan; semua?: boolean; onSemua?: () => void }) {
  const L = semua ? d.per_dept : d.per_dept.slice(0, 8);
  return (
    <section className="card">
      <div className="row-h">
        <h2>Kepadatan per departemen</h2>
        {onSemua && d.per_dept.length > 8 && (
          <button className="btn s" onClick={onSemua}>{semua ? "8 terbesar" : `Semua ${d.per_dept.length}`}</button>
        )}
      </div>
      <Bars items={L.map((x) => ({ l: x.dept, v: x.ang, w: pct(x.ang, x.jml), t: `${pct(x.ang, x.jml)}% · ${num(x.jml)}` }))} max={100} />
    </section>
  );
}
