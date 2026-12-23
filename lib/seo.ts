import type { Metadata } from "next";

export const base = "https://fsbimadiun.or.id";
export const site = "SBTP-FSBI Madiun";
export const pages = {
  "/kebijakan-privasi": [
    "Kebijakan Privasi",
    "Penggunaan data Google Drive, penyimpanan hasil, izin lokasi dan cara mencabut akses pada Generator Link PDF FSBI."
  ],
  "/syarat-ketentuan": [
    "Syarat dan Ketentuan",
    "Panduan penggunaan Generator Link PDF FSBI dan tanggung jawab pengguna saat membagikan tautan dokumen."
  ],
  "/berita": [
    "Berita",
    "Kabar kegiatan, advokasi, dan pengumuman SBTP-FSBI PT. Global Way Indonesia."
  ],
  "/bacaan": [
    "Bacaan",
    "Temukan bahan bacaan dan informasi untuk anggota SBTP-FSBI Madiun."
  ],
  "/tools": [
    "Tools buruh",
    "Akses kalender lembur, kalkulator pesangon, Ketenagakerjaan AI, dan alat pengolah foto."
  ],
  "/tools/hukum": [
    "Ketenagakerjaan AI",
    "Telusuri peraturan ketenagakerjaan dan baca penjelasan AI."
  ],
  "/tools/link-pdf": [
    "Generator Link PDF",
    "Susun daftar link PDF dari Google Drive, periksa nomor karyawan ganda dan unduh hasilnya dalam Excel atau CSV."
  ],
  "/tools/pdf": [
    "Foto ke PDF",
    "Gabungkan beberapa foto menjadi dokumen PDF."
  ],
  "/tools/pas-foto": [
    "Pas foto",
    "Siapkan pas foto sesuai ukuran yang dibutuhkan."
  ],
  "/tools/lembur": [
    "Kalender lembur",
    "Catat waktu lembur dan hitung perkiraan upah lembur."
  ],
  "/tools/pesangon": [
    "Hitung pesangon PHK",
    "Hitung perkiraan pesangon berdasarkan upah dan masa kerja."
  ]
} as const;

export function pageMeta(path: keyof typeof pages): Metadata {
  const [name, description] = pages[path];
  const title = name + " | " + site;
  const url = base + path;
  const images = [base + "/logo.png"];
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, images, siteName: site, locale: "id_ID", type: "website" },
    twitter: { title, description, images, card: "summary" },
  };
}
