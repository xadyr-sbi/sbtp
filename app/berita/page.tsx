import Link from "next/link";
import type { Metadata } from "next";
import { Band, NavPublik } from "@/components/Publik";
import { Headline, BarisBerita, Terpopuler } from "@/components/KartuBerita";
import { sbPublik } from "@/lib/supabase/publik";
import { KAT_BERITA, KAT_DIHAPUS, type Berita } from "@/lib/berita";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Berita SBTP-FSBI", description: "Kabar kegiatan, advokasi, dan pengumuman SBTP-FSBI PT. Global Way Indonesia." };

const KOLOM = "id,slug,judul,kategori,ringkas,foto,foto_ket,utama,terbit_at,dibaca";

export default async function HalBerita({ searchParams }: { searchParams: Promise<{ k?: string; q?: string }> }) {
  const { k, q } = await searchParams;
  const s = sbPublik();
  let query = s.from("berita").select(KOLOM).eq("terbit", true).order("terbit_at", { ascending: false }).limit(40);
  if (k) query = query.eq("kategori", k);
  if (q) query = query.ilike("judul", `%${q.replace(/[%_]/g, "")}%`);
  const [{ data }, { data: pop }, { data: kats }] = await Promise.all([
    query,
    s.from("berita").select(KOLOM).eq("terbit", true).order("dibaca", { ascending: false }).limit(5),
    s.from("berita").select("kategori").eq("terbit", true).limit(500),
  ]);
  const L = (data || []) as unknown as Berita[];
  const semuaKat = [...new Set([...KAT_BERITA, ...((kats || []) as { kategori: string }[]).map((x) => x.kategori)])].filter((c) => !KAT_DIHAPUS.includes(c));
  const utama = !k && !q ? L.find((b) => b.utama) || L[0] : null;
  const sisa = L.filter((b) => b !== utama);

  return (
    <>
      <Band>
        <div className="hero">
          <div className="slogan">Kabar serikat</div>
          <h1>Berita SBTP-FSBI</h1>
        </div>
      </Band>
      <main className="page">
        <nav className="chips" aria-label="Kategori berita">
          <Link href="/berita" className={"chip" + (!k ? " on" : "")}>Semua</Link>
          {semuaKat.map((x) => <Link key={x} href={`/berita?k=${encodeURIComponent(x)}`} className={"chip" + (k === x ? " on" : "")}>{x}</Link>)}
        </nav>
        <form className="search" action="/berita">
          {k && <input type="hidden" name="k" value={k} />}
          <input name="q" defaultValue={q} placeholder="Cari berita…" aria-label="Cari berita" />
        </form>
        <div className="kolom-berita">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {utama && <Headline b={utama} />}
            <section className="card" style={{ gap: 0 }}>
              <h2 style={{ marginBottom: 6 }}>{q ? `Hasil cari "${q}"` : k ? k : "Berita terbaru"}</h2>
              {sisa.map((b) => <BarisBerita key={b.id} b={b} />)}
              {!L.length && <p className="empty">Belum ada berita{k ? " di kategori ini" : ""}.</p>}
            </section>
          </div>
          <Terpopuler L={(pop || []) as unknown as Berita[]} />
        </div>
      </main>
      <NavPublik />
    </>
  );
}
