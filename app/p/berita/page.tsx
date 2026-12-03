"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { Kerangka } from "@/components/Loading";
import { sb } from "@/lib/supabase/client";
import { waktuRelatif, type Berita } from "@/lib/berita";

export default function DaftarBeritaP() {
  const [L, setL] = useState<Berita[] | null>(null);
  const muat = useCallback(async () => {
    const { data } = await sb().from("berita").select("id,slug,judul,kategori,foto,utama,terbit,terbit_at,dibaca,updated_at,penulis").order("updated_at", { ascending: false }).limit(200);
    setL((data as Berita[]) || []);
  }, []);
  useEffect(() => { muat(); }, [muat]);

  async function hapus(b: Berita) {
    if (!confirm(`Hapus berita "${b.judul}" permanen?`)) return;
    const { error } = await sb().from("berita").delete().eq("id", b.id);
    if (error) { toast(error.message); return; }
    toast("Berita dihapus.");
    muat();
  }
  function bagikan(b: Berita) {
    const url = `${location.origin}/berita/${b.slug}`;
    const n = navigator as Navigator;
    if (n.share) n.share({ title: b.judul, text: b.judul, url }).catch(() => {});
    else window.open("https://wa.me/?text=" + encodeURIComponent(`${b.judul}\n${url}`), "_blank", "noopener");
  }

  return (
    <>
      <PBand judul="Berita" sub="Tulis & terbitkan kabar serikat" />
      <main className="page">
        <div className="btns">
          <Link href="/p/berita/tulis" className="btn p"><Ikon n="plus" s={18} />Tulis berita</Link>
          <Link href="/berita" target="_blank" className="btn">Lihat halaman berita</Link>
        </div>
        {L === null ? <Kerangka baris={4} /> : (
          <section className="card" style={{ gap: 0 }}>
            {L.map((b) => (
              <div key={b.id} className="bl" style={{ flexWrap: "wrap" }}>
                {b.foto ? <img className="th" src={b.foto} alt="" style={{ width: 88 }} /> : <span className="th" style={{ width: 88 }} />}
                <span style={{ flex: "1 1 160px", minWidth: 0 }}>
                  <span style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="kat">{b.kategori}</span>
                    {b.terbit ? <span className="tag ok">Terbit</span> : <span className="tag g">Draf</span>}
                    {b.utama && b.terbit && <span className="tag y">Utama</span>}
                  </span>
                  <h3>{b.judul}</h3>
                  <span className="waktu">{b.terbit ? `${waktuRelatif(b.terbit_at)} · dibaca ${b.dibaca}` : `diubah ${waktuRelatif(b.updated_at)}`}</span>
                </span>
                <span className="btns" style={{ width: "100%", justifyContent: "flex-end" }}>
                  <Link className="btn s" href={`/p/berita/tulis?id=${b.id}`}>Ubah</Link>
                  {b.terbit && <a className="btn s" href={`/berita/${b.slug}`} target="_blank" rel="noopener">Lihat</a>}
                  {b.terbit && <button className="btn s wa" onClick={() => bagikan(b)}><Ikon n="wa" s={16} />Bagikan</button>}
                  <button className="btn s x" onClick={() => hapus(b)}>Hapus</button>
                </span>
              </div>
            ))}
            {!L.length && <p className="empty">Belum ada berita. Ketuk &quot;Tulis berita&quot; untuk mulai.</p>}
          </section>
        )}
      </main>
    </>
  );
}
