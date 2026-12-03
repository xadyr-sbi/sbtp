import Link from "next/link";
import Kepala from "@/components/Kepala";
import RingkasanView from "@/components/RingkasanView";

export default function Beranda() {
  return (
    <>
      <Kepala
        kanan={
          <>
            <Link href="/keluhan" className="tombol">Kirim Keluhan</Link>
            <Link href="/login" className="tombol abu">Login Pengurus</Link>
          </>
        }
      />
      <main className="wadah">
        <section className="hero">
          <div className="slogan">Berani · Jujur · Cerdas · Militan</div>
          <h1>Ringkasan SBTP-FSBI</h1>
          <p>Gambaran umum keanggotaan dan aspirasi anggota. Data pribadi tidak ditampilkan di halaman ini.</p>
        </section>
        <RingkasanView />
      </main>
    </>
  );
}
