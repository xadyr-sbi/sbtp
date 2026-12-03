import Link from "next/link";
import { waktuRelatif, type Berita } from "@/lib/berita";

export function Headline({ b }: { b: Berita }) {
  return (
    <Link href={`/berita/${b.slug}`} className="hl">
      {b.foto && <img src={b.foto} alt={b.foto_ket || b.judul} />}
      <div className="ov">
        <span className="kat">{b.kategori}</span>
        <h2>{b.judul}</h2>
        <span className="waktu">{waktuRelatif(b.terbit_at)}</span>
      </div>
    </Link>
  );
}

export function BarisBerita({ b }: { b: Berita }) {
  return (
    <Link href={`/berita/${b.slug}`} className="bl">
      {b.foto ? <img className="th" src={b.foto} alt="" loading="lazy" /> : <span className="th" />}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="kat">{b.kategori}</span>
        <h3>{b.judul}</h3>
        <span className="waktu">{waktuRelatif(b.terbit_at)}</span>
      </span>
    </Link>
  );
}

export function Terpopuler({ L }: { L: Berita[] }) {
  if (!L.length) return null;
  return (
    <section className="card">
      <h2>Terpopuler</h2>
      <div className="populer">{L.map((b) => <Link key={b.id} href={`/berita/${b.slug}`}>{b.judul}</Link>)}</div>
    </section>
  );
}
