import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import TautanLayanan from "@/components/TautanLayanan";
import { Band, NavPublik } from "@/components/Publik";
import KartuTools, { JudulTools } from "@/components/KartuTools";

const alat = [
  { href: "https://pay-slip.globalway.co.id/", ikon: "wallet", warna: "emas", judul: "Slip Gaji PT. GWI", info: "Buka situs resmi perusahaan", kategori: ["Upah & hak"] },
  { href: "/tools/lembur", ikon: "cal", warna: "merah", judul: "Kalender lembur", info: "Catat jam dan hitung upah lembur", kategori: ["Upah & hak"] },
  { href: "/tools/hukum", ikon: "scale", warna: "ungu", judul: "Ketenagakerjaan AI", info: "Cari pasal dan hak pekerja", kategori: ["Upah & hak"] },
  { href: "/tools/pesangon", ikon: "calc", warna: "toska", judul: "Hitung pesangon PHK", info: "Perkirakan hak saat PHK", kategori: ["Upah & hak"] },
  { href: "/tools/pdf", ikon: "doc", warna: "jingga", judul: "Foto ke PDF", info: "Gabungkan foto jadi satu PDF", kategori: ["Dokumen","Foto"] },
  { href: "/tools/link-pdf", ikon: "link", warna: "hijau", judul: "Generator Link PDF", info: "Ekspor tautan Google Drive ke Excel", kategori: ["Dokumen"] },
  { href: "/tools/cv", ikon: "card", warna: "biru", judul: "CV Builder", info: "Buat CV dari 6 template", kategori: ["Dokumen"] },
  { href: "/tools/pas-foto", ikon: "user", warna: "langit", judul: "Pas Foto", info: "Ganti latar dan ukuran foto", kategori: ["Foto"] },
];

export const metadata = pageMeta("/tools");

export default function Tools() {
  return (
    <>
      <Band><JudulTools /></Band>
      <main className="page">
        <KartuTools alat={alat} />
        <p className="hint" style={{ textAlign: "center" }}>Hasil hitungan adalah perkiraan hak minimal menurut aturan. Bila ada selisih dengan yang Anda terima, sampaikan lewat menu <Link href="/keluhan">Keluhan</Link>.</p>
        <TautanLayanan />
      </main>
      <NavPublik />
    </>
  );
}
