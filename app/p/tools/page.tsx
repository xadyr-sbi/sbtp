import Link from "next/link";
import { PBand } from "@/components/ShellPengurus";
import { Ikon } from "@/components/ui";

const ALAT = [
  { href: "/p/tools/tanam-saham", ikon: "wallet", judul: "Tanam Saham", tag: ["Proposal & bagi hasil", "Bukti usaha", "Unduh Excel"] },
  { href: "/p/tools/foto-dokumen", ikon: "doc", judul: "Foto jadi Excel / Word", tag: ["Foto tabel/daftar → Excel", "Foto dokumen → Word (tabel dirapikan)", "Dibantu AI"] },
  { href: "/p/tools/gabung-excel", ikon: "gabung", judul: "Gabung data Excel", tag: ["Perbarui data lama dari data baru", "Data lama tetap aman"] },
];

export default function ToolsPengurus() {
  return (
    <>
      <PBand judul="Tools pengurus" sub="Khusus pengurus" />
      <main className="page">
        <div className="alat-grid">
          {ALAT.map((a) => (
            <Link key={a.href} href={a.href} className="alat">
              <span className="alat-ico"><Ikon n={a.ikon} s={28} /></span>
              <span className="alat-tx">
                <b>{a.judul}</b>
                <span className="alat-tag">{a.tag.map((t) => <i key={t}>{t}</i>)}</span>
              </span>
              <Ikon n="right" s={20} />
            </Link>
          ))}
          <Link href="/tools" className="alat">
            <span className="alat-ico"><Ikon n="tools" s={28} /></span>
            <span className="alat-tx">
              <b>Tools buruh (umum)</b>
              <span className="alat-tag"><i>Lembur, pesangon, hukum, foto ke PDF</i></span>
            </span>
            <Ikon n="right" s={20} />
          </Link>
        </div>
      </main>
    </>
  );
}
