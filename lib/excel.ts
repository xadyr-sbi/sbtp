import * as XLSX from "xlsx";
import type { Karyawan } from "./types";

type Baris = Omit<Karyawan, "id">;

// Nama kolom di Excel -> kolom database. Huruf besar/kecil & spasi diabaikan.
const PETA: Record<string, keyof Baris> = {
  nik: "nik", noinduk: "nik", nomorinduk: "nik", noinduk_karyawan: "nik", nip: "nik", idkaryawan: "nik",
  nama: "nama", namakaryawan: "nama", namalengkap: "nama",
  bagian: "bagian", departemen: "bagian", dept: "bagian", divisi: "bagian", seksi: "bagian", unit: "bagian",
  jabatan: "jabatan", posisi: "jabatan",
  status: "status_kerja", statuskerja: "status_kerja", statuskaryawan: "status_kerja", statuspegawai: "status_kerja",
  jk: "jenis_kelamin", jeniskelamin: "jenis_kelamin", gender: "jenis_kelamin", lp: "jenis_kelamin",
  tglmasuk: "tanggal_masuk", tanggalmasuk: "tanggal_masuk", tmt: "tanggal_masuk", mulaikerja: "tanggal_masuk", joindate: "tanggal_masuk",
  nohp: "no_hp", hp: "no_hp", notelp: "no_hp", telepon: "no_hp", wa: "no_hp", nowa: "no_hp",
  anggota: "anggota", anggotaserikat: "anggota", statusanggota: "anggota",
};

// Kolom yang diabaikan (nomor urut)
const ABAIKAN = new Set(["no", "nourut", "nomor", "urut"]);

function kunci(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function keTanggal(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) {
    const d = new Date(v.getTime() - v.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 10);
  }
  if (typeof v === "number") {
    const p = XLSX.SSF.parse_date_code(v);
    if (p) return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  }
  const s = String(v).trim();
  // dd/mm/yyyy atau dd-mm-yyyy
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return null;
}

function keBoolean(v: unknown) {
  const s = String(v ?? "").trim().toLowerCase();
  return ["ya", "y", "yes", "1", "true", "anggota", "aktif", "v", "✓"].includes(s);
}

export type HasilBaca = { baris: Baris[]; dilewati: number; kolomDikenal: string[]; kolomLain: string[] };

export async function bacaExcel(file: File): Promise<HasilBaca> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null, raw: true });

  const kolomDikenal = new Set<string>();
  const kolomLain = new Set<string>();
  const hasil: Baris[] = [];
  let dilewati = 0;

  for (const r of rows) {
    const b: Baris = {
      nik: null, nama: "", bagian: null, jabatan: null, status_kerja: null,
      jenis_kelamin: null, tanggal_masuk: null, no_hp: null, anggota: false, data_lain: {},
    };
    for (const [judul, nilai] of Object.entries(r)) {
      if (ABAIKAN.has(kunci(judul))) continue;
      const tujuan = PETA[kunci(judul)];
      if (!tujuan) {
        if (nilai !== null && nilai !== "" && !/^__EMPTY/.test(judul)) {
          b.data_lain[judul] = nilai instanceof Date ? keTanggal(nilai) : nilai;
          kolomLain.add(judul);
        }
        continue;
      }
      kolomDikenal.add(judul);
      if (tujuan === "tanggal_masuk") b.tanggal_masuk = keTanggal(nilai);
      else if (tujuan === "anggota") b.anggota = keBoolean(nilai);
      else if (tujuan === "jenis_kelamin") {
        const s = String(nilai ?? "").trim().toUpperCase();
        b.jenis_kelamin = s.startsWith("L") ? "L" : s.startsWith("P") || s.startsWith("W") ? "P" : s || null;
      } else {
        const s = nilai === null ? "" : String(nilai).trim();
        (b as Record<string, unknown>)[tujuan] = s || null;
      }
    }
    if (!b.nama) {
      dilewati++;
      continue;
    }
    hasil.push(b);
  }
  return { baris: hasil, dilewati, kolomDikenal: [...kolomDikenal], kolomLain: [...kolomLain] };
}

export function unduhExcel(nama: string, data: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  XLSX.writeFile(wb, nama);
}
