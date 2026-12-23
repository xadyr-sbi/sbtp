import { PBand } from "@/components/ShellPengurus";
import KartuTools, { JudulTools } from "@/components/KartuTools";

const alat = [
  { href: "/p/tools/tanam-saham", ikon: "trend", warna: "emas", judul: "Tanam Saham", info: "Kelola proposal, modal, bukti usaha, dan bagi hasil." },
  { href: "/p/tools/foto-dokumen", ikon: "camera", warna: "biru", judul: "Foto jadi Excel / Word", info: "Ubah foto menjadi dokumen dengan bantuan AI." },
  { href: "/p/tools/gabung-excel", ikon: "table", warna: "hijau", judul: "Gabung data Excel", info: "Perbarui data dari file baru tanpa menghapus data lama." },
  { href: "/tools", ikon: "tools", warna: "merah", judul: "Tools buruh (umum)", info: "Lembur, pesangon, hukum, dan dokumen." },
];

export default function ToolsPengurus() {
  return (
    <>
      <PBand judul="SBTP-FSBI" sub="Ruang pengurus"><JudulTools pengurus /></PBand>
      <main className="page">
        <KartuTools alat={alat} pengurus />
      </main>
    </>
  );
}
