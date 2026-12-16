import Link from "next/link";
import type { Metadata } from "next";
import { Band, NavPublik } from "@/components/Publik";

export const metadata: Metadata = { title: "Permainan — SBTP-FSBI" };

const GAMES = [
  { href: "/game/blok", emoji: "🧩", nama: "Game Blok", ket: "Susun balok, hancurkan baris, kejar rekor. Ada balok FSBI penghancur ganda." },
  { href: "/game/ketik", emoji: "⌨️", nama: "Tes Ketik 10 Jari", ket: "Uji kecepatan & ketepatan mengetik. Lihat KPM-mu dan adu cepat di papan peringkat." },
  { href: "/game/snake", emoji: "🐍", nama: "Snake", ket: "Game ular klasik. Makan sebanyak mungkin tanpa menabrak dinding atau badan sendiri." },
];

export default function PermainanHub() {
  return (
    <>
      <Band>
        <div className="hero"><h1>Permainan</h1><p>Pilih permainan · asah otak atau uji ketik</p></div>
      </Band>
      <main className="page" style={{ maxWidth: 560 }}>
        <div className="gamehub">
          {GAMES.map((g) => (
            <Link key={g.href} href={g.href} className="gcard">
              <span className="ge">{g.emoji}</span>
              <div className="gci"><b>{g.nama}</b><span>{g.ket}</span></div>
              <span className="garrow">›</span>
            </Link>
          ))}
        </div>
        <Link href="/" className="btn full" style={{ marginTop: 16 }}>‹ Beranda</Link>
      </main>
      <NavPublik />
    </>
  );
}
