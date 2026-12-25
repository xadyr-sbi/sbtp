"use client";

import { KolomCari } from "@/components/KolomCari";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { DaftarBacaan, KunciKeuangan } from "@/components/DaftarBacaan";
import { useAkun } from "@/components/Akun";
import { Ikon } from "@/components/ui";
import { Kerangka } from "@/components/Loading";
import { sb } from "@/lib/supabase/client";
import type { Bacaan } from "@/lib/types";

function Isi() {
  const sp = useSearchParams();
  const [k, setK] = useState(sp.get("k") === "keuangan" ? "keuangan" : "bacaan");
  const [q, setQ] = useState("");
  const [L, setL] = useState<Bacaan[] | null>(null);
  const akun = useAkun();
  const login = !!akun?.peran;
  useEffect(() => {
    if (akun === undefined) return;
    sb().from("bacaan").select("*").order("created_at", { ascending: false }).then(({ data }) => setL((data as Bacaan[]) || []));
  }, [akun]);
  const tampil = (L || []).filter((b) => b.kategori === k && (!q || [b.judul, b.rin, b.isi].join(" ").toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <main className="page">
      <section className="card">
        <div className="chips" role="tablist">
          <button role="tab" aria-selected={k === "bacaan"} className={"chip" + (k === "bacaan" ? " on" : "")} onClick={() => setK("bacaan")}>Bacaan</button>
          <button role="tab" aria-selected={k === "keuangan"} className={"chip" + (k === "keuangan" ? " on" : "")} onClick={() => setK("keuangan")}>{!login && <Ikon n="lock" s={14} />}Laporan keuangan</button>
        </div>
        {k === "keuangan" && akun !== undefined && !login ? (
          <KunciKeuangan />
        ) : (
          <>
            <div className="search"><KolomCari label="Cari"><input enterKeyHint="search" placeholder={k === "keuangan" ? "Cari laporan…" : "Cari bacaan…"} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" /></KolomCari></div>
            {L === null ? <Kerangka baris={4} kartu={1} /> : <DaftarBacaan L={tampil} kosong={k === "keuangan" ? "Belum ada laporan keuangan." : undefined} />}
          </>
        )}
      </section>
    </main>
  );
}

export default function HalBacaan() {
  return (
    <>
      <Band>
        <div className="hero"><h1>Bacaan</h1><p>Dokumen, pengumuman, dan materi dari pengurus SBTP-FSBI. Laporan keuangan khusus anggota yang login.</p></div>
      </Band>
      <Suspense><Isi /></Suspense>
      <NavPublik />
    </>
  );
}
