import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import TautanLayanan from "@/components/TautanLayanan";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";

export const metadata = pageMeta("/tools");

const ALAT: { href: string; ikon: string; judul: string; isi: string; tag: string[]; luar?: boolean }[] = [
  {
    href: "https://pay-slip.globalway.co.id/", ikon: "wallet", judul: "SLIP GAJI PT. GWI", luar: true,
    isi: "Buka slip gaji resmi PT. Global Way Indonesia. Cocokkan upah lembur di slip dengan hasil Kalender lembur.",
    tag: ["Situs resmi perusahaan", "Terbuka di tab baru"],
  },
  {
    href: "/tools/lembur", ikon: "cal", judul: "Kalender lembur",
    isi: "Catat jam lembur per tanggal. Tanggal merah otomatis, total upah lembur sebulan langsung keluar.",
    tag: ["Tarif hari kerja & libur", "Bisa dibagikan ke WA"],
  },
  {
    href: "/tools/hukum", ikon: "hukum", judul: "Ketenagakerjaan AI",
    isi: "Cari hak Anda di UU ketenagakerjaan. Ketik “PHK”, “lembur”, “demo” — muncul pasal, bunyi, sanksi, dan cara menyelesaikan masalah.",
    tag: ["UU 27/2026 & UU 21/2000", "Mode ringan & AI lokal"],
  },
  {
    href: "/tools/pdf", ikon: "doc", judul: "Foto ke PDF",
    isi: "Gabungkan foto dokumen jadi satu PDF. Luruskan yang miring, potong 4 sudut, dan jadikan seperti hasil scan.",
    tag: ["Mode scan dokumen", "Kirim PDF ke WA"],
  },
  {
    href: "/tools/link-pdf", ikon: "share", judul: "Generator Link PDF",
    isi: "Ambil link PDF dari Google Drive, periksa nomor ganda dan unduh Excel.",
    tag: ["Google Drive", "Cek duplikat", "Unduh Excel"],
  },
  {
    href: "/tools/cv", ikon: "doc", judul: "CV Builder",
    isi: "Buat CV profesional dengan pilihan template, pengaturan foto dan unduh PDF.",
    tag: ["6 pilihan template", "Gratis tanpa watermark"],
  },
  {
    href: "/tools/pas-foto", ikon: "user", judul: "Pas Foto",
    isi: "Ganti background foto jadi merah, biru, atau putih — lalu unduh ukuran 3×4 dan 4×6 siap cetak. Background dihapus otomatis.",
    tag: ["Ukuran 3×4 & 4×6", "Diproses di HP, privat"],
  },
  {
    href: "/tools/pesangon", ikon: "calc", judul: "Hitung pesangon PHK",
    isi: "Perkiraan uang pesangon, penghargaan masa kerja, penggantian hak, dan uang pisah sesuai alasan PHK.",
    tag: ["UU 27/2026 & PP 35/2021", "Pekerja kontrak juga"],
  },
];

export default function Tools() {
  return (
    <>
      <Band>
        <div className="hero">
          <div className="slogan">Alat bantu buruh</div>
          <h1>Tools</h1>
          <p>Hitung sendiri hak Anda. Semua perhitungan berjalan di HP Anda; angka upah tidak dikirim ke mana pun.</p>
        </div>
      </Band>
      <main className="page">
        <div className="alat-grid">
          {ALAT.map((a) => {
            const isi = (
              <>
                <span className="alat-ico"><Ikon n={a.ikon} s={28} /></span>
                <span className="alat-tx">
                  <b>{a.judul}</b>
                  <span className="alat-tag">{a.tag.map((t) => <i key={t}>{t}</i>)}</span>
                </span>
                <Ikon n={a.luar ? "out" : "right"} s={20} />
              </>
            );
            // Start the Drive tool in its own document with its route-specific CSP.
            if (a.href === "/tools/link-pdf") return <a key={a.href} href={a.href} className="alat">{isi}</a>;
            return a.luar ? (
              <a key={a.href} href={a.href} className="alat luar" target="_blank" rel="noopener noreferrer">{isi}</a>
            ) : (
              <Link key={a.href} href={a.href} className="alat">{isi}</Link>
            );
          })}
        </div>
        <p className="hint" style={{ textAlign: "center" }}>Hasil hitungan adalah perkiraan hak minimal menurut aturan. Bila ada selisih dengan yang Anda terima, sampaikan lewat menu <Link href="/keluhan">Keluhan</Link>.</p>
        <TautanLayanan />
      </main>
      <NavPublik />
    </>
  );
}
