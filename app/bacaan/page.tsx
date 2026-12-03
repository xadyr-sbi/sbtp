"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { DaftarBacaan } from "@/components/DaftarBacaan";
import { Kerangka } from "@/components/Loading";
import { sb } from "@/lib/supabase/client";
import type { Bacaan } from "@/lib/types";

function Isi() {
  const sp = useSearchParams();
  const [k, setK] = useState(sp.get("k") === "keuangan" ? "keuangan" : "bacaan");
  const [q, setQ] = useState("");
  const [L, setL] = useState<Bacaan[] | null>(null);
  useEffect(() => {
    sb().from("bacaan").select("*").order("created_at", { ascending: false }).then(({ data }) => setL((data as Bacaan[]) || []));
  }, []);
  const tampil = (L || []).filter((b) => b.kategori === k && (!q || (b.judul + " " + (b.rin || "")).toLowerCase().includes(q.toLowerCase())));
  return (
    <main className="page">
      <section className="card">
        <div className="chips" role="tablist">
          <button role="tab" aria-selected={k === "bacaan"} className={"chip" + (k === "bacaan" ? " on" : "")} onClick={() => setK("bacaan")}>Bacaan</button>
          <button role="tab" aria-selected={k === "keuangan"} className={"chip" + (k === "keuangan" ? " on" : "")} onClick={() => setK("keuangan")}>Laporan keuangan</button>
        </div>
        <label className="search"><span className="sr" hidden>Cari</span><input placeholder="Cari bacaan…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari bacaan" /></label>
        {L === null ? <Kerangka baris={4} kartu={1} /> : <DaftarBacaan L={tampil} />}
      </section>
    </main>
  );
}

export default function HalBacaan() {
  return (
    <>
      <Band>
        <div className="hero"><h1>Bacaan</h1><p>Dokumen, pengumuman, materi, dan laporan keuangan dari pengurus SBTP-FSBI.</p></div>
      </Band>
      <Suspense><Isi /></Suspense>
      <NavPublik />
    </>
  );
}
