"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MENU_P, PBand, keluar } from "@/components/ShellPengurus";
import { Ikon } from "@/components/ui";

export default function Lainnya() {
  const router = useRouter();
  return (
    <>
      <PBand judul="Menu lainnya" sub="Pengurus" />
      <main className="page">
        <section className="card">
          <div className="list">
            {MENU_P.filter((m) => !m.hp).map((m) => (
              <Link key={m.href} href={m.href} className="item"><span className="ico r"><Ikon n={m.ikon} s={20} /></span><span className="tx"><b>{m.label}</b></span><Ikon n="right" s={18} /></Link>
            ))}
            <Link href="/tools" className="item"><span className="ico r"><Ikon n="tools" s={20} /></span><span className="tx"><b>Tools lembur &amp; pesangon</b><small>Kalender lembur, hitung pesangon PHK</small></span><Ikon n="right" s={18} /></Link>
            <Link href="/" className="item"><span className="ico"><Ikon n="home" s={20} /></span><span className="tx"><b>Lihat halaman umum</b></span><Ikon n="right" s={18} /></Link>
            <button className="item" onClick={() => keluar(router)}><span className="ico"><Ikon n="out" s={20} /></span><span className="tx"><b>Keluar</b></span></button>
          </div>
        </section>
      </main>
    </>
  );
}
