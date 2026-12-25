"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { useAkun } from "@/components/Akun";
import {
  DaftarBacaan,
  bukaPrivat,
  privat,
  linkBacaan,
} from "@/components/DaftarBacaan";
import { Sampul, menit } from "@/components/KartuBacaan";
import TeksBacaan from "@/components/TeksBacaan";
import { Ikon } from "@/components/ui";
import { tglID } from "@/lib/fmt";
import { sb } from "@/lib/supabase/client";
import type { Bacaan } from "@/lib/types";

export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const akun = useAkun();
  return (
    <>
      <Band />
      <main className="page detailBaca">
        {akun !== undefined && (
          <Pembaca key={id + ":" + akun?.peran} id={id} login={!!akun?.peran} />
        )}
        <Link href="/bacaan" className="btn full">
          ‹ Semua bacaan
        </Link>
      </main>
      <NavPublik />
    </>
  );
}

function Pembaca({ id, login }: { id: string; login: boolean }) {
  const [b, setB] = useState<Bacaan | null>();
  const [gagal, setGagal] = useState(false);
  const [lain, setLain] = useState<Bacaan[]>([]);
  const [uk, setUk] = useState(18);
  const artikel = useRef<HTMLElement>(null),
    garis = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let aktif = true;
    async function muat() {
      const { data, error } = await sb()
        .from("bacaan")
        .select("*")
        .eq("kategori", "bacaan")
        .eq("id", id)
        .maybeSingle();
      if (!aktif) return;
      setGagal(!!error);
      setB(data as Bacaan | null);
      if (!data) return;
      if (data.dibaca != null) {
        void sb()
          .rpc("catat_baca_artikel", { p_id: id })
          .then(({ data: n }) => {
            if (aktif && typeof n === "number")
              setB((old) => (old ? { ...old, dibaca: n } : old));
          });
      }
      const res = await sb()
        .from("bacaan")
        .select("*")
        .eq("kategori", "bacaan")
        .neq("id", id)
        .order("created_at", { ascending: false })
        .limit(3);
      if (aktif) setLain((res.data || []) as Bacaan[]);
    }
    void muat();
    return () => {
      aktif = false;
    };
  }, [id]);
  useEffect(() => {
    const el = artikel.current;
    if (!el) return;
    function update() {
      const rect = el!.getBoundingClientRect();
      const ratio = Math.max(
        0,
        Math.min(1, -rect.top / Math.max(1, rect.height - innerHeight + 80)),
      );
      if (garis.current)
        garis.current.style.transform =
          "scaleX(" + (rect.bottom <= innerHeight - 80 ? 1 : ratio) + ")";
    }
    const obs = new ResizeObserver(update);
    obs.observe(el);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      obs.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [b]);
  if (b === undefined) return <p role="status">Memuat bacaan…</p>;
  if (!b)
    return (
      <section className="card">
        {gagal
          ? "Bacaan gagal dimuat. Coba muat ulang halaman."
          : "Bacaan tidak tersedia atau akses terbatas."}
        {!login && !gagal && (
          <Link
            className="btn"
            href={"/masuk?ke=" + encodeURIComponent("/bacaan/" + id)}
          >
            Masuk sebagai anggota
          </Link>
        )}
      </section>
    );
  return (
    <>
      <div
        ref={garis}
        className="progresBaca"
        style={{ transform: "scaleX(0)" }}
      />
      <article className="artikel-wrap" ref={artikel}>
        <Link className="kat" href="/bacaan">
          {b.khusus ? "Bacaan khusus anggota" : "Bacaan"}
        </Link>
        <h1>{b.judul}</h1>
        <div className="byline">
          <b>Pengurus SBTP–FSBI Madiun</b>
          <span>{tglID(b.tgl)}</span>
          {b.isi && <span>{menit(b)} menit baca</span>}
          {b.dibaca != null && (
            <span>{b.dibaca.toLocaleString("id-ID")} kali dibaca</span>
          )}
        </div>
        <Sampul b={b} besar />
        {b.rin && (
          <p className="ringkasBaca" style={{ fontSize: uk - 1 }}>
            {b.rin}
          </p>
        )}
        {b.isi && (
          <>
            <div className="btns" style={{ marginTop: 12 }}>
              <button
                className="btn s"
                aria-label="Perkecil huruf"
                disabled={uk <= 16}
                onClick={() => setUk(uk - 2)}
              >
                A−
              </button>
              <button
                className="btn s"
                aria-label="Perbesar huruf"
                disabled={uk >= 26}
                onClick={() => setUk(uk + 2)}
              >
                A+
              </button>
            </div>
            <div className="artikel" style={{ fontSize: uk }}>
              <TeksBacaan isi={b.isi} />
            </div>
          </>
        )}
        <div className="btns">
          {b.file_path && (
            <a
              className="btn s"
              href={linkBacaan(b)}
              onClick={privat(b) ? (e) => void bukaPrivat(e, b) : undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              {b.file_type === "application/pdf" ? "Buka PDF" : "Buka lampiran"}
            </a>
          )}
          {b.url && /^https?:\/\//i.test(b.url) && (
            <a
              className="btn s"
              href={b.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Buka tautan
            </a>
          )}
          {!b.khusus && b.wadah !== "keuangan" && (
            <a
              className="btn s"
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(
                  b.judul + "\n" + window.location.origin + "/bacaan/" + id,
                )
              }
            >
              <Ikon n="wa" s={18} />
              Bagikan ke WhatsApp
            </a>
          )}
        </div>
      </article>
      {!!lain.length && (
        <section className="card">
          <h2>Baca juga</h2>
          <DaftarBacaan L={lain} />
        </section>
      )}
    </>
  );
}
