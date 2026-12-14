// Gabung data Excel (khusus pengurus): perbarui file lama dengan file baru.
// Aturan: baris dicocokkan lewat kolom kunci; kolom yang dicentang "ditimpa" diisi dari file baru,
// kecuali sel file baru kosong (isi lama tetap). Baris yang tidak ada di file baru tetap utuh.
// Semua berjalan di browser; file tidak dikirim ke server.
import * as XLSX from "xlsx";

export type Sel = { v: string | number | boolean; w?: string; z?: string };
export type Lembar = { nama: string; grid: (Sel | null)[][]; nKolom: number };
export type Berkas = { nama: string; xlsx: boolean; buf: ArrayBuffer; lembar: Lembar[] };

export const huruf = (c: number) => XLSX.utils.encode_col(c);

export async function bacaBerkas(file: File): Promise<Berkas> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellNF: true, cellDates: false });
  const lembar: Lembar[] = wb.SheetNames.map((nama) => {
    const ws = wb.Sheets[nama];
    const grid: (Sel | null)[][] = [];
    let nKolom = 0;
    if (ws["!ref"]) {
      const r = XLSX.utils.decode_range(ws["!ref"]);
      for (let i = 0; i <= r.e.r; i++) {
        const baris: (Sel | null)[] = [];
        for (let j = 0; j <= r.e.c; j++) {
          const c = ws[XLSX.utils.encode_cell({ r: i, c: j })] as XLSX.CellObject | undefined;
          if (!c || c.v === undefined || c.v === null || (c.t === "s" && String(c.v).trim() === "")) { baris.push(null); continue; }
          if (c.t === "e") { baris.push(null); continue; }
          const v = c.v instanceof Date ? c.v.toISOString() : (c.v as string | number | boolean);
          baris.push({ v, w: c.w, z: typeof c.z === "string" ? c.z : undefined });
          nKolom = Math.max(nKolom, j + 1);
        }
        grid.push(baris);
      }
    }
    return { nama, grid, nKolom };
  });
  return { nama: file.name, xlsx: /\.xls[xm]$/i.test(file.name), buf, lembar };
}

export const teks = (s: Sel | null | undefined) => (s == null ? "" : s.w ?? String(s.v)).replace(/\s+/g, " ").trim();
const kosong = (s: Sel | null | undefined) => s == null || teks(s) === "";

/** Tebak baris judul: baris (dari 30 teratas) dengan sel teks terbanyak. */
export function tebakJudul(l: Lembar) {
  let best = 0, skor = -1;
  for (let i = 0; i < Math.min(30, l.grid.length); i++) {
    const n = l.grid[i].filter((s) => s && typeof s.v === "string" && isNaN(Number(s.v))).length;
    if (n > skor) { skor = n; best = i; }
  }
  return best;
}

export function daftarKolom(l: Lembar, judul: number) {
  return Array.from({ length: l.nKolom }, (_, c) => ({ c, huruf: huruf(c), judul: teks(l.grid[judul]?.[c]) }));
}

/** Nilai kunci yang disamakan: tanpa spasi berlebih, huruf kecil, nol di depan angka diabaikan. */
export function normKunci(s: Sel | null | undefined) {
  if (s == null) return "";
  if (typeof s.v === "number") return String(s.v);
  let t = String(s.v).replace(/\s+/g, " ").trim().toLowerCase();
  if (/^\d+$/.test(t)) t = t.replace(/^0+(?=\d)/, "");
  return t;
}
function sama(a: Sel | null | undefined, b: Sel | null | undefined) {
  if (kosong(a) && kosong(b)) return true;
  if (kosong(a) || kosong(b)) return false;
  const x = a!.v, y = b!.v;
  const nx = typeof x === "number" ? x : Number(String(x).trim());
  const ny = typeof y === "number" ? y : Number(String(y).trim());
  if (String(x).trim() !== "" && String(y).trim() !== "" && !isNaN(nx) && !isNaN(ny) && (typeof x === "number" || typeof y === "number")) return Math.abs(nx - ny) < 1e-9;
  return String(x).replace(/\s+/g, " ").trim() === String(y).replace(/\s+/g, " ").trim();
}

export type Setelan = {
  judulLama: number; judulBaru: number;
  kunci: number[]; timpa: number[];
  acuan: "isi" | "baris"; mode: "semua" | "salah";
  tambahBaru: boolean; warnai: boolean; log: boolean;
};
export type Ubah = { r: number; c: number; lama: Sel | null; baru: Sel };
export type Hasil = {
  ubah: Ubah[];
  barisDiubah: number;
  baru: number[];            // indeks baris di file baru yang ditambahkan
  tidakAda: number[];        // indeks baris file lama yang tidak ditemukan di file baru
  dipertahankan: number;     // sel kosong di file baru, isi lama tetap
  kunciKosong: number;       // baris lama tanpa nilai kunci
  gandaBaru: string[];       // nilai kunci yang muncul ganda di file baru
  gandaLama: string[];
  bedaJudul: { c: number; lama: string; baru: string }[];
  totalLama: number;
};

const adaIsi = (row: (Sel | null)[] | undefined) => !!row && row.some((s) => !kosong(s));

export function labelKunci(l: Lembar, r: number, kunci: number[]) {
  return kunci.map((c) => teks(l.grid[r]?.[c])).filter(Boolean).join(" / ");
}

export function gabung(lama: Lembar, baru: Lembar, s: Setelan): Hasil {
  const h: Hasil = { ubah: [], barisDiubah: 0, baru: [], tidakAda: [], dipertahankan: 0, kunciKosong: 0, gandaBaru: [], gandaLama: [], bedaJudul: [], totalLama: 0 };
  for (const c of [...new Set([...s.kunci, ...s.timpa])].sort((a, b) => a - b)) {
    const a = teks(lama.grid[s.judulLama]?.[c]), b = teks(baru.grid[s.judulBaru]?.[c]);
    if (a.toLowerCase() !== b.toLowerCase()) h.bedaJudul.push({ c, lama: a, baru: b });
  }
  const dataLama: number[] = [], dataBaru: number[] = [];
  for (let r = s.judulLama + 1; r < lama.grid.length; r++) if (adaIsi(lama.grid[r])) dataLama.push(r);
  for (let r = s.judulBaru + 1; r < baru.grid.length; r++) if (adaIsi(baru.grid[r])) dataBaru.push(r);
  h.totalLama = dataLama.length;
  if (!s.kunci.length && s.acuan === "isi") return h;

  const dipakai = new Set<number>();
  const cari = new Map<number, number>(); // baris lama -> baris baru
  let adaDiLama: (r: number) => boolean = () => false; // baris baru yang kuncinya sudah ada di file lama bukan baris baru

  if (s.acuan === "baris") {
    for (const r of dataLama) {
      const nr = s.judulBaru + (r - s.judulLama);
      if (adaIsi(baru.grid[nr])) { cari.set(r, nr); dipakai.add(nr); }
    }
  } else if (s.mode === "semua" || s.kunci.length === 1) {
    const kk = (g: Lembar, r: number) => {
      const parts = s.kunci.map((c) => normKunci(g.grid[r]?.[c]));
      return parts.some((p) => p === "") ? "" : parts.join("\u0001");
    };
    const idx = new Map<string, number>();
    for (const r of dataBaru) {
      const k = kk(baru, r);
      if (!k) continue;
      if (idx.has(k)) h.gandaBaru.push(labelKunci(baru, r, s.kunci));
      idx.set(k, r); // yang terakhir dipakai
    }
    const lihatLama = new Set<string>();
    for (const r of dataLama) {
      const k = kk(lama, r);
      if (!k) { h.kunciKosong++; continue; }
      if (lihatLama.has(k)) h.gandaLama.push(labelKunci(lama, r, s.kunci));
      lihatLama.add(k);
      const nr = idx.get(k);
      if (nr != null) { cari.set(r, nr); dipakai.add(nr); }
    }
    adaDiLama = (r) => lihatLama.has(kk(baru, r));
  } else {
    const idx = s.kunci.map(() => new Map<string, number>());
    for (const r of dataBaru) s.kunci.forEach((c, i) => { const k = normKunci(baru.grid[r]?.[c]); if (k) idx[i].set(k, r); });
    for (const r of dataLama) {
      let nr: number | undefined, adaKunci = false;
      s.kunci.forEach((c, i) => { const k = normKunci(lama.grid[r]?.[c]); if (!k) return; adaKunci = true; if (nr == null) nr = idx[i].get(k); });
      if (!adaKunci) { h.kunciKosong++; continue; }
      if (nr != null) { cari.set(r, nr); dipakai.add(nr); }
    }
    const nilaiLama = s.kunci.map((c) => new Set(dataLama.map((r) => normKunci(lama.grid[r]?.[c])).filter(Boolean)));
    adaDiLama = (r) => s.kunci.some((c, i) => { const k = normKunci(baru.grid[r]?.[c]); return !!k && nilaiLama[i].has(k); });
  }

  const kunciSet = new Set(s.kunci);
  for (const r of dataLama) {
    const nr = cari.get(r);
    if (nr == null) { h.tidakAda.push(r); continue; }
    let ada = false;
    for (const c of s.timpa) {
      if (kunciSet.has(c)) continue;
      const nv = baru.grid[nr]?.[c], ov = lama.grid[r]?.[c];
      if (kosong(nv)) { if (!kosong(ov)) h.dipertahankan++; continue; }
      if (sama(ov, nv)) continue;
      h.ubah.push({ r, c, lama: ov ?? null, baru: nv! });
      ada = true;
    }
    if (ada) h.barisDiubah++;
  }
  if (s.tambahBaru) {
    for (const r of dataBaru) {
      if (dipakai.has(r) || adaDiLama(r)) continue;
      if (s.acuan === "isi" && s.kunci.every((c) => normKunci(baru.grid[r]?.[c]) === "")) continue;
      h.baru.push(r);
    }
  }
  return h;
}

// ---------------- menulis hasil (.xlsx) ----------------
const KUNING = "FFFFE699", HIJAU = "FFC6EFCE";

type ExcelJSmod = typeof import("exceljs");
type WS = import("exceljs").Worksheet;

function nilaiExcel(s: Sel | null | undefined) {
  if (s == null) return null;
  return s.v as string | number | boolean;
}

export async function buatHasil(
  fLama: Berkas, lama: Lembar, baru: Lembar, s: Setelan, h: Hasil,
): Promise<{ blob: Blob; nama: string; formatAsli: boolean }> {
  const mod = (await import("exceljs")) as unknown as { default?: ExcelJSmod } & ExcelJSmod;
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  let ws: WS | undefined;
  let formatAsli = false;
  if (fLama.xlsx) {
    try {
      await wb.xlsx.load(fLama.buf);
      ws = wb.getWorksheet(lama.nama);
      formatAsli = !!ws;
    } catch { ws = undefined; }
  }
  if (!ws) {
    // file .xls/.csv (atau gagal dibuka): susun ulang dari isi file lama
    wb.worksheets.slice().forEach((w) => wb.removeWorksheet(w.id));
    ws = wb.addWorksheet(lama.nama.slice(0, 31) || "Data");
    lama.grid.forEach((row, r) => row.forEach((sel, c) => {
      if (!sel) return;
      const cell = ws!.getCell(r + 1, c + 1);
      cell.value = nilaiExcel(sel);
      if (sel.z && sel.z !== "General") cell.numFmt = sel.z;
    }));
    ws.getRow(s.judulLama + 1).font = { bold: true };
  }
  const isi = (r: number, c: number, sel: Sel | null | undefined, warna: string | null, catatan?: string) => {
    const cell = ws!.getCell(r + 1, c + 1);
    cell.value = nilaiExcel(sel);
    const gaya = { ...(cell.style || {}) } as Record<string, unknown>;
    if (sel?.z && sel.z !== "General" && (!cell.numFmt || cell.numFmt === "General")) gaya.numFmt = sel.z;
    if (warna) gaya.fill = { type: "pattern", pattern: "solid", fgColor: { argb: warna } };
    cell.style = gaya as unknown as import("exceljs").Style;
    if (catatan) cell.note = catatan;
  };

  for (const u of h.ubah) isi(u.r, u.c, u.baru, s.warnai ? KUNING : null, s.warnai ? "Sebelumnya: " + (teks(u.lama) || "(kosong)") : undefined);

  // baris baru ditaruh di bawah data terakhir file lama, gaya meniru baris di atasnya
  let akhir = lama.grid.length - 1;
  while (akhir > s.judulLama && !adaIsi(lama.grid[akhir])) akhir--;
  const contoh = ws.getRow(akhir + 1);
  h.baru.forEach((nr, i) => {
    const r = akhir + 1 + i;
    const row = baru.grid[nr] || [];
    const n = Math.max(row.length, lama.nKolom);
    for (let c = 0; c < n; c++) {
      const cell = ws!.getCell(r + 1, c + 1);
      cell.style = { ...(contoh.getCell(c + 1).style || {}) } as import("exceljs").Style;
      isi(r, c, row[c], s.warnai ? HIJAU : null);
    }
  });

  if (s.log) {
    let nm = "Log Perubahan", k = 2;
    while (wb.getWorksheet(nm)) nm = `Log Perubahan ${k++}`;
    const lg = wb.addWorksheet(nm);
    const jl = (c: number) => `${huruf(c)} — ${teks(lama.grid[s.judulLama]?.[c]) || "(tanpa judul)"}`;
    lg.columns = [
      { header: "No", width: 6 }, { header: "Baris", width: 8 }, { header: "Kunci", width: 26 },
      { header: "Kolom", width: 24 }, { header: "Data lama", width: 28 }, { header: "Data baru", width: 28 }, { header: "Keterangan", width: 30 },
    ];
    lg.getRow(1).font = { bold: true };
    lg.views = [{ state: "frozen", ySplit: 1 }];
    let no = 1;
    for (const u of h.ubah) lg.addRow([no++, u.r + 1, labelKunci(lama, u.r, s.kunci), jl(u.c), teks(u.lama), teks(u.baru), "Diperbarui"]);
    h.baru.forEach((nr, i) => lg.addRow([no++, akhir + 2 + i, labelKunci(baru, nr, s.kunci), "", "", "", "Baris baru (dari baris " + (nr + 1) + " file baru)"]));
    for (const r of h.tidakAda) lg.addRow([no++, r + 1, labelKunci(lama, r, s.kunci), "", "", "", "Tidak ada di file baru — tetap"]);
    if (no === 1) lg.addRow(["", "", "", "", "", "", "Tidak ada perubahan"]);
  }

  const out = await wb.xlsx.writeBuffer();
  const dasar = fLama.nama.replace(/\.[^.]+$/, "");
  const d = new Date();
  const tgl = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return {
    blob: new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    nama: `${dasar}_gabungan_${tgl}.xlsx`,
    formatAsli,
  };
}
