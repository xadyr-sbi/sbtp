import * as XLSX from "xlsx";
import type { Karyawan } from "./types";

const clean = (v: unknown) => String(v ?? "").replace(/_x000D_/gi, "").replace(/\s+/g, " ").trim();
const xdate = (v: unknown): string | null => {
  if (v === "" || v == null) return null;
  if (typeof v === "number") return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 864e5)).toISOString().slice(0, 10);
  const s = clean(v);
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
};
const bigNum = (v: unknown) => (typeof v === "number" ? String(BigInt(Math.round(v))) : clean(v));
const JK: Record<string, string> = { female: "Perempuan", male: "Laki-laki" };
const KW: Record<string, string> = { unmarried: "Belum kawin", married: "Kawin", divorced: "Cerai", widowed: "Cerai mati" };

/** Membaca file Excel soal kuis. Kolom: A pertanyaan, B-E pilihan A-D, F jawaban (A/B/C/D atau 1-4). */
export async function bacaSoalKuis(file: File): Promise<{ pertanyaan: string; opsi: string[]; jawaban: number }[]> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const name = wb.SheetNames[0];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { header: "A", raw: true, defval: "" });
  const hi = raw.findIndex((r) => /pertanyaan|soal/i.test(clean(r.A)));
  const start = hi >= 0 ? hi + 1 : 0;
  const peta: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
  const out: { pertanyaan: string; opsi: string[]; jawaban: number }[] = [];
  for (const r of raw.slice(start)) {
    const q = clean(r.A);
    const opsi = [clean(r.B), clean(r.C), clean(r.D), clean(r.E)].filter((x) => x !== "");
    const jraw = clean(r.F).toUpperCase().replace(/[^A-D1-4]/g, "");
    const jawaban = peta[jraw];
    if (!q || opsi.length < 2 || jawaban == null || jawaban >= opsi.length) continue;
    out.push({ pertanyaan: q, opsi, jawaban });
  }
  if (!out.length) throw new Error("Tidak ada soal valid. Pastikan kolom: Pertanyaan, Pilihan A-D, Jawaban (A/B/C/D).");
  return out;
}

/** Membaca file ALL EMPLOYEE (sheet ALLkaryawan, header "Staff No." di kolom B) */
export async function bacaKaryawan(file: File): Promise<{ sheet: string; rows: Karyawan[] }> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const name = wb.SheetNames.find((n) => /allkaryawan/i.test(n.replace(/\s/g, ""))) || wb.SheetNames[0];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { header: "A", raw: true, defval: "" });
  const hi = raw.findIndex((r) => /staff\s*no/i.test(clean(r.B)));
  if (hi < 0) throw new Error('Kolom "Staff No." (kolom B) tidak ditemukan.');
  const seen = new Map<string, Karyawan>();
  for (const r of raw.slice(hi + 1)) {
    const no = clean(r.B), nama = clean(r.C);
    if (!no || !nama) continue;
    const j = r.J;
    const ang = !(j === "" || j == null || j === 0 || clean(j) === "");
    const jk = clean(r.H), kw = clean(r.I);
    seen.set(no, {
      no_staff: no, nama, kpj: bigNum(r.D) || null, dept: clean(r.E) || null,
      jk: JK[jk.toLowerCase()] || jk || null, kawin: KW[kw.toLowerCase()] || kw || null,
      serikat: ang, iuran: ang ? Math.round(Number(j) || 0) : 0,
      lahir: xdate(r.L), nik: bigNum(r.M) || null, masuk: xdate(r.N), posisi: clean(r.P) || null,
      status: clean(r.R).toUpperCase() || null, alamat: clean(r.X) || null, telp: clean(r.Z) || null, hp: clean(r.AC) || null,
    });
  }
  return { sheet: name, rows: [...seen.values()] };
}
