import { base, site } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Band, NavPublik } from "@/components/Publik";
import IsiBerita from "@/components/IsiBerita";
import BeritaInteraksi from "@/components/BeritaInteraksi";
import { BarisBerita } from "@/components/KartuBerita";
import { HitungBaca, Bagikan } from "@/components/AksiBerita";
import { sbServer } from "@/lib/supabase/server";
import { menitBaca, ringkasDari, waktuLengkap, type Berita } from "@/lib/berita";

export const dynamic = "force-dynamic";

async function ambil(slug: string) {
  const { data } = await (await sbServer()).from("berita").select("*").eq("slug", slug).eq("terbit", true).maybeSingle();
  return data as Berita | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const b = await ambil((await params).slug);
  if (!b) return { title: "Berita tidak ditemukan" };
  const desc = ringkasDari(b);
  const url = base + "/berita/" + encodeURIComponent(b.slug);
  const images = [b.foto || base + "/logo.png"];
  return {
    title: `${b.judul} | SBTP-FSBI`,
    description: desc,
    alternates: { canonical: url },
    openGraph: { title: b.judul, description: desc, type: "article", url, siteName: site, images },
    twitter: { images, card: b.foto ? "summary_large_image" : "summary", title: b.judul, description: desc },
  };
}

export default async function DetailBerita({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await ambil(slug);
  if (!b) notFound();
  const { data: lain } = await (await sbServer()).from("berita").select("id,slug,judul,kategori,foto,terbit_at").eq("terbit", true).neq("id", b.id).order("terbit_at", { ascending: false }).limit(4);

  return (
    <>
      <Band />
      <main className="page" style={{ maxWidth: 760 }}>
        <HitungBaca id={b.id} />
        <article className="artikel-wrap">
          <Link href={`/berita?k=${encodeURIComponent(b.kategori)}`} className="kat" style={{ textDecoration: "none" }}>{b.kategori}</Link>
          <h1>{b.judul}</h1>
          <div className="byline">
            <span><b>{b.penulis || "Pengurus SBTP-FSBI"}</b> · SBTP-FSBI</span>
            <span>{waktuLengkap(b.terbit_at)}</span>
            <span>{menitBaca(b.isi)} menit baca · dibaca {b.dibaca.toLocaleString("id-ID")} kali</span>
          </div>
          {b.foto && (
            <figure className="fotoutama">
              <img src={b.foto} alt={b.foto_ket || b.judul} />
              {b.foto_ket && <figcaption>{b.foto_ket}</figcaption>}
            </figure>
          )}
          <IsiBerita isi={b.isi} />
          <Bagikan judul={b.judul} slug={b.slug} />
          <BeritaInteraksi beritaId={b.id} ke={"/berita/" + b.slug} />
        </article>
        {lain && lain.length > 0 && (
          <section className="card" style={{ gap: 0 }}>
            <h2 style={{ marginBottom: 6 }}>Baca juga</h2>
            {(lain as unknown as Berita[]).map((x) => <BarisBerita key={x.id} b={x} />)}
          </section>
        )}
        <Link href="/berita" className="btn full">‹ Semua berita</Link>
      </main>
      <NavPublik />
    </>
  );
}
