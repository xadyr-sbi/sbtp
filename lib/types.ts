export type Karyawan = {
  id: string;
  nik: string | null;
  nama: string;
  bagian: string | null;
  jabatan: string | null;
  status_kerja: string | null;
  jenis_kelamin: string | null;
  tanggal_masuk: string | null;
  no_hp: string | null;
  anggota: boolean;
  data_lain: Record<string, unknown>;
};

export type Keluhan = {
  id: string;
  created_at: string;
  nama: string | null;
  nik: string | null;
  bagian: string | null;
  no_hp: string | null;
  anonim: boolean;
  kategori: string;
  isi: string;
  status: "baru" | "diproses" | "selesai";
  tanggapan: string | null;
};

export type Kta = {
  id: string;
  nomor_kta: string;
  karyawan_id: string | null;
  nama: string;
  nik: string | null;
  bagian: string | null;
  tanggal_terbit: string;
  berlaku_sampai: string | null;
  status: "aktif" | "nonaktif";
};

export type Ringkasan = {
  total_karyawan: number;
  total_anggota: number;
  laki_laki: number;
  perempuan: number;
  kta_aktif: number;
  keluhan_total: number;
  keluhan_baru: number;
  keluhan_proses: number;
  keluhan_selesai: number;
  per_bagian: { bagian: string; jumlah: number; anggota: number }[];
  per_status_kerja: { status: string; jumlah: number }[];
  diperbarui: string;
};

export const KATEGORI_KELUHAN = [
  "Upah / Lembur",
  "BPJS / Jaminan Sosial",
  "Cuti / Izin",
  "K3 (Keselamatan Kerja)",
  "Perlakuan Atasan",
  "Status Kerja / Kontrak",
  "Fasilitas",
  "Lainnya",
];

export function tgl(s: string | null | undefined) {
  if (!s) return "-";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}
