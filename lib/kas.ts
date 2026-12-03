import type { Iuran } from "./types";

export type Kas = { awal?: string; mulai?: string };
const filled = (v: unknown) => v != null && v !== "";

/** Saldo berjalan per bulan untuk tahun tertentu (dipindahkan dari dashboard lama) */
export function kasRows(year: number, kas: Kas, iur: Iuran[]) {
  const res: ({ sisa: number; saldo: number } | null)[] = Array(12).fill(null);
  if (!kas.mulai) return res;
  let [sy, sm] = kas.mulai.split("-").map(Number);
  sm--;
  let run = +(kas.awal || 0) || 0;
  const now = new Date(), ny = now.getFullYear(), nm = now.getMonth();
  const get = (y: number, m: number) => iur.find((r) => r.tahun === y && r.bulan === m);
  for (let y = sy; y <= year; y++)
    for (let m = y === sy ? sm : 0; m < 12; m++) {
      const r = get(y, m), has = filled(r?.terima) || filled(r?.keluar), sisa = run;
      run = run + (Number(r?.terima) || 0) - (Number(r?.keluar) || 0);
      if (y === year) res[m] = (y > ny || (y === ny && m > nm)) && !has ? null : { sisa, saldo: run };
    }
  return res;
}

export function saldoKini(kas: Kas, iur: Iuran[]) {
  const n = new Date();
  const r = kasRows(n.getFullYear(), kas, iur);
  for (let m = n.getMonth(); m >= 0; m--) if (r[m]) return r[m]!.saldo;
  return kas.mulai ? +(kas.awal || 0) || 0 : null;
}
