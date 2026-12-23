"use client";

import Pintasan from "@/components/Pintasan";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import TautanLayanan from "@/components/TautanLayanan";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";
import { useRingkasan, judulRingkasan, KartuAngka, KartuDept } from "@/components/RingkasanPublik";
import GrafikAnggota from "@/components/GrafikAnggota";
import { DaftarBacaan, KunciKeuangan } from "@/components/DaftarBacaan";
import { useAkun } from "@/components/Akun";
import ProfilSerikat from "@/components/ProfilSerikat";
import { KerangkaAngka } from "@/components/Loading";
import { BarisBerita } from "@/components/KartuBerita";
import type { Berita } from "@/lib/berita";
import { sb } from "@/lib/supabase/client";
import { seenSet } from "@/lib/umkmSeen";
import { useOrg } from "@/lib/data";
import { lengkapiProfil, type Profil } from "@/lib/profil";
import type { Bacaan } from "@/lib/types";

const BLNK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const fmtK = (s?: string | null) => { if (!s) return ""; const d = new Date(s); return `${d.getDate()} ${BLNK[d.getMonth()]}, ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`; };
const hariLagi = (s: string) => Math.ceil((new Date(s).getTime() - Date.now()) / 86400000);

export default function Beranda() {
  const { d, err } = useRingkasan();
  const { org } = useOrg();
  const [semua, setSemua] = useState(false);
  const [baca, setBaca] = useState<Bacaan[]>([]);
  const akun = useAkun();
  const [profil, setProfil] = useState<Profil>(lengkapiProfil());
  const [hal, setHal] = useState(0);
  const [berita, setBerita] = useState<Berita[]>([]);
  const [umkmBaru, setUmkmBaru] = useState(0);
  const [kuisN, setKuisN] = useState<{ judul: string; st: "live" | "soon" | "selesai"; mulai: string | null; sampai: string | null } | null>(null);
  const [login, setLogin] = useState(false);
  const [pengTeks, setPengTeks] = useState<string | null>(null);
  const geser = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      // notifikasi kuis: tampil untuk semua, termasuk yang belum login
      const { data: k } = await sb().from("kuis").select("judul,mulai,aktif_sampai").eq("aktif", true).order("dibuat", { ascending: false }).limit(1).maybeSingle();
      if (k) {
        const now = Date.now();
        const mMs = k.mulai ? new Date(k.mulai).getTime() : null;
        const sMs = k.aktif_sampai ? new Date(k.aktif_sampai).getTime() : null;
        const st = mMs !== null && now < mMs ? "soon" : sMs !== null && now > sMs ? "selesai" : "live";
        setKuisN({ judul: k.judul, st, mulai: k.mulai, sampai: k.aktif_sampai });
      }
      // pengumuman berjalan kustom (diprioritaskan di atas notif kuis)
      const { data: pg } = await sb().from("pengaturan").select("v").eq("k", "pengumuman").maybeSingle();
      const pv = pg?.v as { teks?: string; aktif?: boolean } | undefined;
      if (pv?.aktif && pv.teks?.trim()) setPengTeks(pv.teks.trim());
      // umkm baru: hanya untuk yang sudah login
      const { data: { user } } = await sb().auth.getUser();
      setLogin(!!user);
      if (!user) return;
      const { data } = await sb().from("umkm").select("id,user_id");
      if (!data) return;
      const seen = seenSet();
      setUmkmBaru((data as { id: string; user_id: string }[]).filter((x) => x.user_id !== user.id && !seen.includes(x.id)).length);
    })();
  }, []);

  useEffect(() => {
    sb().from("pengaturan").select("v").eq("k", "profil").maybeSingle().then(({ data }) => data?.v && setProfil(lengkapiProfil(data.v as Partial<Profil>)));
    sb().from("berita").select("id,slug,judul,kategori,foto,terbit_at").eq("terbit", true).order("terbit_at", { ascending: false }).limit(3).then(({ data }) => setBerita((data as Berita[]) || []));
    if (location.hash === "#profil") setTimeout(() => ke(1, false), 50);
  }, []);
  useEffect(() => {
    if (akun === undefined) return;
    sb().from("bacaan").select("*").order("created_at", { ascending: false }).limit(20).then(({ data }) => setBaca((data as Bacaan[]) || []));
  }, [akun]);

  function ke(i: number, halus = true) {
    const el = geser.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: halus ? "smooth" : "auto" });
    setHal(i);
    window.scrollTo({ top: 0, behavior: halus ? "smooth" : "auto" });
  }
  function onScroll() {
    const el = geser.current;
    if (el) setHal(Math.round(el.scrollLeft / el.clientWidth));
  }

  const keu = baca.filter((b) => b.kategori === "keuangan").slice(0, 2);
  const umum = baca.filter((b) => b.kategori !== "keuangan").slice(0, 4);
  const pesanKuis = kuisN && kuisN.st !== "selesai"
    ? (kuisN.st === "live"
      ? <><b>{kuisN.judul}</b> sedang berlangsung!{kuisN.sampai ? ` Berakhir ${fmtK(kuisN.sampai)}.` : ""} Ayo ikut &amp; rebut hadiahnya!</>
      : <><b>{kuisN.judul}</b> akan dimulai {fmtK(kuisN.mulai)}. Siapkan dirimu!</>)
    : null;

  return (
    <div className="nexus">
      <Band tall>
        <div className="hero">
          <div className="slogan">Berani · Jujur · Cerdas · Militan</div>
          {hal === 0 ? (
            <>
              <h1>Bersatu.<br />Berjuang.<br /> <b>Menang.</b></h1>
              <p>Wadah resmi perjuangan hak pekerja — transparan, terorganisir, dan berpihak pada anggota.</p>
              {!login && (
                <div className="cta">
                  <Link href="/masuk" className="hbtn p">Masuk anggota</Link>
                  <Link href="/keluhan" className="hbtn o">Lapor keluhan</Link>
                </div>
              )}
            </>
          ) : (
            <>
              <h1>Profil serikat pekerja</h1>
              <p>Berdiri 19 Desember 2019 · pengurus periode {profil.periode}</p>
            </>
          )}
          <div className="tabs2" role="tablist" aria-label="Isi beranda">
            <button role="tab" aria-selected={hal === 0} className={hal === 0 ? "on" : ""} onClick={() => ke(0)}>Ringkasan</button>
            <button role="tab" aria-selected={hal === 1} className={hal === 1 ? "on" : ""} onClick={() => ke(1)}>Profil serikat</button>
          </div>
          <div className="dots" aria-hidden="true"><i className={hal === 0 ? "on" : ""} /><i className={hal === 1 ? "on" : ""} /></div>
        </div>
      </Band>
      <div className="swipe" ref={geser} onScroll={onScroll}>
        <div className="panel" role="tabpanel" aria-label="Ringkasan" aria-hidden={hal !== 0} style={hal !== 0 ? { maxHeight: "100svh", overflow: "hidden" } : undefined}>
          <main className="page ringkasan-beranda" style={{ marginTop: 0 }}>
            {pengTeks ? (
              <div className="kuis-note reveal">
                <span className="i">📣</span>
                <span className="mrq"><span className="trk"><span>{pengTeks}</span><span className="dup" aria-hidden="true">{pengTeks}</span></span></span>
              </div>
            ) : pesanKuis ? (
              <Link href="/kuis" className="kuis-note reveal">
                <span className="i">📣</span>
                <span className="mrq"><span className="trk"><span>{pesanKuis}</span><span className="dup" aria-hidden="true">{pesanKuis}</span></span></span>
                <span className="go">Ikut ›</span>
              </Link>
            ) : null}
            <Pintasan>
              <Link href={login ? "/kuis" : "/masuk?ke=/kuis"} className="htile">
                {kuisN && (kuisN.st === "live"
                  ? <span className="tile-badge txt live"><span className="d" />LIVE</span>
                  : kuisN.st === "soon"
                    ? <span className="tile-badge txt soon">⏳ {kuisN.mulai && hariLagi(kuisN.mulai) >= 2 ? `${hariLagi(kuisN.mulai)} HARI` : "SEGERA"}</span>
                    : <span className="tile-badge txt selesai">SELESAI</span>)}
                <span className="ic"><Ikon n="kuis" s={20} /></span><b>Kuis Lomba</b><span>Adu cepat, kumpul poin</span>
              </Link>
              <Link href="/game" className="htile"><span className="ic"><Ikon n="game" s={20} /></span><b>Permainan</b><span>Game Blok &amp; Tes Ketik</span></Link>
              <Link href="/tools" className="htile"><span className="ic"><Ikon n="tools" s={20} /></span><b>Kalkulator & alat</b><span>Lembur, pesangon, slip</span></Link>
              <Link href="/tools/hukum" className="htile"><span className="ic"><Ikon n="book" s={20} /></span><b>Hukum</b><span>Cari pasal &amp; hak Anda</span></Link>
              <Link href="/tools/pas-foto" className="htile studio"><span className="ic"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M3 6h5l2-3h4l2 3h5v14H3Z"/><circle cx="12" cy="13" r="4"/></svg></span><b>Pas Foto</b><span>Ganti latar dengan AI</span></Link>
              <Link href="/umkm" className="htile">{umkmBaru > 0 && <span className="tile-badge">{umkmBaru > 99 ? "99+" : umkmBaru}</span>}<span className="ic"><Ikon n="umkm" s={20} /></span><b>UMKM</b><span>Lapak jualan anggota</span></Link>
            </Pintasan>
            <div className="news-stats">
            {berita.length > 0 && (
              <section className="card reveal" style={{ gap: 0 }}>
                <div className="row-h" style={{ marginBottom: 6 }}><h2>Berita terbaru</h2><Link href="/berita">Semua berita</Link></div>
                {berita.map((b) => <BarisBerita key={b.id} b={b} />)}
              </section>
            )}
            {d && <GrafikAnggota d={d} />}
            </div>
            <div className="angka-beranda">
              {err && <div className="err">Ringkasan belum bisa dimuat: {err}</div>}
              {d ? <KartuAngka d={d} /> : !err && <KerangkaAngka />}
            </div>
            <div className="cols reveal">
              {akun && d && d.per_dept.length > 0 && <KartuDept d={d} semua={semua} onSemua={() => setSemua(!semua)} />}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {keu.length > 0 ? (
                  <section className="card">
                    <div className="row-h"><h2>Laporan keuangan</h2><Link href="/bacaan?k=keuangan">Semua</Link></div>
                    <DaftarBacaan L={keu} />
                  </section>
                ) : akun === null ? (
                  <section className="card"><KunciKeuangan ringkas /></section>
                ) : null}
                <section className="card">
                  <div className="row-h"><h2>Bacaan terbaru</h2><Link href="/bacaan">Lihat semua</Link></div>
                  <DaftarBacaan L={umum} />
                </section>
              </div>
            </div>
            <button className="btn full" onClick={() => ke(1)}>Lihat profil serikat ›</button>
            <TautanLayanan />
          </main>
        </div>
        <div className="panel" role="tabpanel" aria-label="Profil serikat" aria-hidden={hal !== 1} style={hal !== 1 ? { maxHeight: "100svh", overflow: "hidden" } : undefined}>
          <main className="page" style={{ marginTop: 0 }}>
            <ProfilSerikat p={profil} org={org} anggota={d?.ang} />
            <TautanLayanan />
          </main>
        </div>
      </div>
      <NavPublik />
    </div>
  );
}
