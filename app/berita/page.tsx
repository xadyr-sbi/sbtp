import { KolomCari } from "@/components/KolomCari";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { Band, NavPublik } from "@/components/Publik";
import { Headline, BarisBerita, Terpopuler } from "@/components/KartuBerita";
import { sbServer } from "@/lib/supabase/server";
import { KAT_BERITA, KAT_DIHAPUS, type Berita } from "@/lib/berita";

export const dynamic = "force-dynamic";
export const metadata = pageMeta("/berita");

const KOLOM = "id,slug,judul,kategori,ringkas,foto,foto_ket,utama,terbit_at,dibaca";

export default async function HalBerita({ searchParams }: { searchParams: Promise<{ k?: string; q?: string }> }) {
  const { k, q } = await searchParams;
  const s = await sbServer();
  const { data: { user } } = await s.auth.getUser();
  const login = !!user;
  const kat = login || k !== "Pengumuman" ? k : undefined; // tamu tak bisa menyaring Pengumuman
  let query = s.from("berita").select(KOLOM).eq("terbit", true).order("terbit_at", { ascending: false }).limit(40);
  if (kat) query = query.eq("kategori", kat);
  if (q) query = query.ilike("judul", `%${q.replace(/[%_]/g, "")}%`);
  const [{ data }, { data: pop }, { data: kats }] = await Promise.all([
    query,
    s.from("berita").select(KOLOM).eq("terbit", true).order("dibaca", { ascending: false }).limit(5),
    s.from("berita").select("kategori").eq("terbit", true).limit(500),
  ]);
  const L = (data || []) as unknown as Berita[];
  const semuaKat = [...new Set([...KAT_BERITA, ...((kats || []) as { kategori: string }[]).map((x) => x.kategori)])].filter((c) => !KAT_DIHAPUS.includes(c) && (login || c !== "Pengumuman"));
  const utama = !kat && !q ? L.find((b) => b.utama) || L[0] : null;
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
          <Link href="/berita" className={"chip" + (!kat ? " on" : "")}>Semua</Link>
          {semuaKat.map((x) => <Link key={x} href={`/berita?k=${encodeURIComponent(x)}`} className={"chip" + (kat === x ? " on" : "")}>{x}</Link>)}
        </nav>
        <form className="search" action="/berita">
          {kat && <input type="hidden" name="k" value={kat} />}
          <KolomCari label="Cari berita" submit><input enterKeyHint="search" name="q" defaultValue={q} placeholder="Cari berita…" aria-label="Cari berita" /></KolomCari>
        </form>
        <div className="kolom-berita">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {utama && <Headline b={utama} />}
            <section className="card" style={{ gap: 0 }}>
              <h2 style={{ marginBottom: 6 }}>{q ? `Hasil cari "${q}"` : kat ? kat : "Berita terbaru"}</h2>
              {sisa.map((b) => <BarisBerita key={b.id} b={b} />)}
              {!L.length && <p className="empty">Belum ada berita{kat ? " di kategori ini" : ""}.</p>}
            </section>
          </div>
          <Terpopuler L={(pop || []) as unknown as Berita[]} />
        </div>
      </main>
      <NavPublik />
    </>
  );
}
