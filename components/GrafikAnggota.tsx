"use client";

import { useMemo, useState } from "react";
import { num } from "@/lib/fmt";
import type { Ringkasan } from "@/lib/types";

const BULAN = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function Line({ data, kumulatif }: { data: (number | null)[]; kumulatif: boolean }) {
  const w = 320, h = 92, pl = 28, pr = 8, pt = 8, pb = 15;
  const vals = data.map((v, i) => ({ v, i })).filter((p) => p.v != null) as { v: number; i: number }[];
  if (!vals.length) return <p className="graf-kosong">Belum ada data untuk tahun ini.</p>;
  const nums = vals.map((p) => p.v);
  const mn = kumulatif ? Math.min(...nums) : 0;
  let mx = Math.max(...nums);
  if (mx <= mn) mx = mn + 1;
  const X = (i: number) => pl + (i * (w - pl - pr)) / 11;
  const Y = (v: number) => pt + ((mx - v) / (mx - mn)) * (h - pt - pb);
  const poly = vals.map((p) => `${X(p.i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(" ");
  const warna = kumulatif ? "var(--red)" : "var(--ok)";
  const garis = [mn, Math.round((mn + mx) / 2), mx].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="graf-svg" role="img" aria-label="Grafik pertumbuhan anggota">
      {garis.map((v) => (
        <g key={v}>
          <line x1={pl} y1={Y(v)} x2={w - pr} y2={Y(v)} className="graf-grid" />
          <text x={pl - 6} y={Y(v) + 3} textAnchor="end" className="graf-ax">{v}</text>
        </g>
      ))}
      <polyline points={poly} fill="none" stroke={warna} strokeWidth={2.2} strokeLinejoin="round" />
      {vals.map((p) => <circle key={p.i} cx={X(p.i)} cy={Y(p.v)} r={2.4} fill={warna} />)}
      {BULAN.map((b, i) => <text key={i} x={X(i)} y={h - 4} textAnchor="middle" className="graf-ax">{b}</text>)}
    </svg>
  );
}

export default function GrafikAnggota({ d }: { d: Ringkasan }) {
  const tumbuh = useMemo(() => d.tumbuh || [], [d.tumbuh]);
  const [kumulatif, setKumulatif] = useState(true);
  const [tahun, setTahun] = useState("");

  const { peta, tahunList, total } = useMemo(() => {
    const peta = new Map<string, number>();
    let total = 0;
    for (const t of tumbuh) { peta.set(t.bln, t.baru); total += t.baru; }
    const tahunList = [...new Set(tumbuh.map((t) => t.bln.slice(0, 4)))].sort();
    return { peta, tahunList, total };
  }, [tumbuh]);

  if (!tumbuh.length) return null;
  const thn = tahun || tahunList[tahunList.length - 1];
  const now = new Date();
  const curY = now.getFullYear(), curM = now.getMonth() + 1;

  const data: (number | null)[] = [];
  let kum = 0;
  for (const t of tumbuh) if (t.bln.slice(0, 4) < thn) kum += t.baru;
  for (let m = 1; m <= 12; m++) {
    const baru = peta.get(`${thn}-${String(m).padStart(2, "0")}`) || 0;
    kum += baru;
    const future = Number(thn) > curY || (Number(thn) === curY && m > curM);
    data.push(future ? null : kumulatif ? kum : baru);
  }

  return (
    <section className="card graf-card">
      <div className="graf-hd">
        <div>
          <h2>Pertumbuhan anggota</h2>
          <span className="graf-sub">{num(total)} anggota · tahun {thn}</span>
        </div>
        <div className="graf-seg" role="tablist">
          <button className={kumulatif ? "on" : ""} onClick={() => setKumulatif(true)}>Total</button>
          <button className={!kumulatif ? "on" : ""} onClick={() => setKumulatif(false)}>Per bulan</button>
        </div>
      </div>
      {tahunList.length > 1 && (
        <div className="graf-th">
          {tahunList.map((y) => <button key={y} className={y === thn ? "on" : ""} onClick={() => setTahun(y)}>{y}</button>)}
        </div>
      )}
      <Line data={data} kumulatif={kumulatif} />
    </section>
  );
}
