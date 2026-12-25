export type Karyawan = {
  no_staff: string; nama: string; kpj: string | null; bpjs_tk_url?: string | null; dept: string | null; jk: string | null;
  kawin: string | null; serikat: boolean; iuran: number; lahir: string | null; nik: string | null;
  masuk: string | null; posisi: string | null; status: string | null; alamat: string | null;
  telp: string | null; hp: string | null; updated_at?: string;
};

export type Keluhan = {
  id: string; nomor: string | null; tgl: string; kat: string; status: string; pic: string | null;
  judul: string; kro: string | null; tun: string | null; tl: string | null; info: string | null;
  no_staff: string | null; nama: string | null; dept: string | null; posisi: string | null;
  serikat: string | null; telp: string | null; selesai: string | null; created_at?: string;
  user_id?: string | null;
};

export type ChatKeluhan = { id: string; dari: "pengurus" | "anggota"; teks: string; created_at: string };

export type Aduan = {
  id: string; created_at: string; user_id: string | null; no_staff: string | null; ditangani: boolean;
  data: { nama?: string; no?: string; dept?: string; wa?: string; kat?: string; judul?: string; kro?: string; tun?: string };
};

export type Bacaan = {
  sampul?: string | null; dibaca?: number;
  id: string; kategori: "bacaan" | "keuangan"; judul: string; rin: string | null; isi?: string | null; url: string | null;
  file_path: string | null; file_name: string | null; file_size: number | null; file_type: string | null;
  tgl: string; created_at: string; wadah?: string | null; khusus?: boolean | null;
};

export type Surat = {
  id?: string; jenis: string; no: string; tgl: string; lamp: string; hal: string; kpd: string; isi: string; tem: string; created_at?: string;
};

export type Iuran = { tahun: number; bulan: number; harus: number | null; terima: number | null; tgl: string | null; keluar: number | null; ket: string | null };

export type Org = {
  nama: string; bukti: string; alamat: string; kota: string; kode: string; noAwal: string;
  wa: string; email: string; pt: string; ketua: string; sekr: string; bend: string; ttd: string;
};

export type Ringkasan = {
  total: number; ang: number; non: number; ang_p: number; ang_l: number; non_p: number; non_l: number;
  kel_buka: number; kel_total: number; per_dept: { dept: string; jml: number; ang: number }[]; diperbarui: string | null;
  kel_baru?: number; kel_proses?: number; kel_selesai?: number;
  tumbuh?: { bln: string; baru: number }[];
};

export const KAT = ["Upah & tunjangan","Lembur","Jam kerja & shift","Cuti & izin","K3 / keselamatan kerja","Kontrak / PKWT / PHK","BPJS / jaminan sosial","Mutasi & jabatan","Sanksi / SP","Perlakuan atasan / intimidasi","Pelecehan / diskriminasi","Fasilitas kerja","Lainnya"];
export const STS = ["Baru","Diproses","Dibawa ke bipartit","Mediasi Disnaker","Selesai"];

export const DEF_ORG: Org = {
  nama: "SBTP-FSBI PT. Global Way Indonesia", bukti: "005/SP – SB/XII/2019",
  alamat: "Jl. Raya Pilang Kenceng Kec. Pilang Kenceng Kab. Madiun", kota: "Madiun",
  kode: "ex/SBTP – FSBI/MDN", noAwal: "", wa: "0816521965", email: "sbtp.fsbi@gmail.com",
  pt: "PT. Global Way Indonesia", ketua: "Sunardi", sekr: "", bend: "", ttd: "",
};

export const emailAnggota = (no: string) => `${String(no).trim().toLowerCase()}@anggota.sbtp-fsbi.id`;

/** No. Anggota di KTA: "sbtp.sbi/" + 5 angka terakhir No. Staff (NIK karyawan). Contoh 100054 -> sbtp.sbi/00054 */
export const noAnggota = (noStaff?: string | null) => {
  if (!noStaff) return "—";
  const d = String(noStaff).replace(/\D/g, "");
  return "sbtp.sbi/" + (d ? d.slice(-5).padStart(5, "0") : String(noStaff).slice(-5));
};
