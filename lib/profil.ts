export type Pengurus = { jabatan: string; nama: string; no?: string; foto?: string };
export type Capaian = { judul: string; ringkas: string; poin: string[] };
export type UmskBaris = { tahun: string; nilai: string; ket: string };
export type Profil = {
  dibentuk: string;      // yyyy-mm-dd
  pembentuk: string;     // jumlah anggota pembentuk
  periode: string;
  visi: string;
  misi: string;          // satu misi per baris
  pengurus: Pengurus[];
  capaian: Capaian[];
  umskJudul: string;
  umskRingkas: string;
  umsk: UmskBaris[];
  tiktok: string;
};

const f = (i: number) => `/pengurus/${i}.jpg`;

export const DEF_PROFIL: Profil = {
  dibentuk: "2019-12-19",
  pembentuk: "30",
  periode: "2024 – 2029",
  visi: "",
  misi: "",
  pengurus: [
    { jabatan: "Ketua", nama: "Sunardi", no: "100054", foto: f(1) },
    { jabatan: "Wakil Ketua", nama: "Agus Supriyanto", no: "100862", foto: f(2) },
    { jabatan: "Sekretaris", nama: "Sonya Dewi A.", no: "100006", foto: f(3) },
    { jabatan: "Sekretaris", nama: "Binty K.N.A", no: "100373", foto: f(4) },
    { jabatan: "Bendahara", nama: "Dada Suratno", no: "100043", foto: f(5) },
    { jabatan: "Bendahara", nama: "Fitri Dwi W.", no: "100028", foto: f(6) },
    { jabatan: "Bidang Pembelaan", nama: "Juli Kuswanto", no: "100498", foto: f(7) },
    { jabatan: "Bidang Pembelaan", nama: "Agung Dwi N.", no: "102315", foto: f(8) },
    { jabatan: "Bidang Pengembangan", nama: "Eko Nur Wibowo", no: "100017", foto: f(9) },
    { jabatan: "Bidang Pengembangan", nama: "Riska Tri Wulan", no: "101012", foto: f(10) },
    { jabatan: "Bidang Pelatihan & Pendidikan", nama: "Sulastri", no: "100022", foto: f(11) },
    { jabatan: "Bidang Pelatihan & Pendidikan", nama: "Julya Dwi P.", no: "102410", foto: f(12) },
    { jabatan: "Bidang Media", nama: "Praditha Vicky S.", no: "100049", foto: f(13) },
    { jabatan: "Bidang Media", nama: "Sofiyana Tri W.", no: "102304", foto: f(14) },
  ],
  capaian: [
    {
      judul: "Penyusunan PKB yang lebih adil",
      ringkas: "SBTP-FSBI ikut menyusun Perjanjian Kerja Bersama (PKB) dengan perusahaan, agar hak dan kewajiban pekerja tertulis jelas dan lebih adil.",
      poin: ["PKB periode 2023 – 2025", "PKB periode 2026 – 2028"],
    },
  ],
  umskJudul: "Memunculkan UMSK Kabupaten Madiun",
  umskRingkas: "Upah minimum sektoral (UMSK) mulai diusulkan setelah Ketua SBTP-FSBI, Sunardi, duduk di Dewan Pengupahan Kabupaten Madiun pada 2024. Sejak 2025, UMSK berlaku di Kabupaten Madiun, termasuk di PT. Global Way Indonesia.",
  umsk: [
    { tahun: "2025", nilai: "Rp2.436.886", ket: "pertama kali" },
    { tahun: "2026", nilai: "Rp2.686.460", ket: "" },
    { tahun: "2027", nilai: "Rp2.877.323", ket: "" },
  ],
  tiktok: "fsbimadiun",
};

export const lengkapiProfil = (v?: Partial<Profil> | null): Profil => ({ ...DEF_PROFIL, ...(v || {}) });
