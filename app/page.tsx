"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { useRingkasan, judulRingkasan, KartuAngka, KartuDept } from "@/components/RingkasanPublik";
import { DaftarBacaan } from "@/components/DaftarBacaan";
import { sb } from "@/lib/supabase/client";
import type { Bacaan } from "@/lib/types";

export default function Beranda() {
  const { d, err } = useRingkasan();
  const [semua, setSemua] = useState(false);
  const [baca, setBaca] = useState<Bacaan[]>([]);
  useEffect(() => {
    sb().from("bacaan").select("*").order("created_at", { ascending: false }).limit(20).then(({ data }) => setBaca((data as Bacaan[]) || []));
  }, []);
  const keu = baca.filter((b) => b.kategori === "keuangan").slice(0, 2);
  const umum = baca.filter((b) => b.kategori !== "keuangan").slice(0, 4);

  return (
    <>
      <Band tall>
        <div className="hero">
          <div className="slogan">Berani · Jujur · Cerdas · Militan</div>
          <h1>{judulRingkasan(d)}</h1>
          <p>No. Bukti Pencatatan 005/SP–SB/XII/2019</p>
        </div>
      </Band>
      <main className="page">
        {err && <div className="err">Ringkasan belum bisa dimuat: {err}</div>}
        {d && <KartuAngka d={d} />}
        <section className="card yel">
          <h2 style={{ fontSize: 19 }}>Punya masalah di tempat kerja?</h2>
          <p style={{ margin: 0, fontSize: 14 }}>Sampaikan ke pengurus. Keluhan hanya dibaca pengurus SBTP-FSBI, boleh tanpa nama.</p>
          <Link href="/keluhan" className="btn k" style={{ alignSelf: "flex-start" }}>Kirim keluhan</Link>
        </section>
        <div className="cols">
          {d && <KartuDept d={d} semua={semua} onSemua={() => setSemua(!semua)} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {keu.length > 0 && (
              <section className="card">
                <div className="row-h"><h2>Laporan keuangan</h2><Link href="/bacaan?k=keuangan">Semua</Link></div>
                <DaftarBacaan L={keu} />
              </section>
            )}
            <section className="card">
              <div className="row-h"><h2>Bacaan terbaru</h2><Link href="/bacaan">Lihat semua</Link></div>
              <DaftarBacaan L={umum} />
            </section>
          </div>
        </div>
      </main>
      <NavPublik />
    </>
  );
}
