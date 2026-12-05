"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";
import { KAT, type Karyawan } from "@/lib/types";

export default function KirimKeluhan() {
  const router = useRouter();
  const [siap, setSiap] = useState(false);
  const [anonim, setAnonim] = useState(false);
  const [diri, setDiri] = useState<Karyawan | null>(null);
  const [kirim, setKirim] = useState(false);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) { router.replace("/masuk?ke=/keluhan"); return; }
      const { data: p } = await sb().from("pengguna").select("peran,no_staff").eq("user_id", user.id).maybeSingle();
      if (p?.peran === "anggota" && p.no_staff) {
        const { data } = await sb().from("karyawan").select("*").eq("no_staff", p.no_staff).maybeSingle();
        if (data) setDiri(data as Karyawan);
      }
      setSiap(true);
    })();
  }, [router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    if (f.get("hp_x")) return; // jebakan robot
    const g = (k: string) => String(f.get(k) || "").trim();
    const d = {
      nama: anonim ? "" : diri?.nama || g("nama"),
      no: anonim ? "" : diri?.no_staff || g("no"),
      dept: diri?.dept || g("dept"),
      wa: anonim ? "" : g("wa") || diri?.telp || "",
      kat: g("kat"), judul: g("judul"), kro: g("kro"), tun: g("tun"), anonim,
    };
    if (!d.dept || !d.judul || !d.kro || (!anonim && !d.nama)) {
      setErr("Lengkapi nama, departemen, judul, dan cerita kejadian.");
      return;
    }
    let last = 0;
    try { last = +(localStorage.getItem("sbtp-adu") || 0); } catch {}
    if (Date.now() - last < 60000) { setErr("Tunggu 1 menit sebelum mengirim lagi."); return; }
    setKirim(true);
    const { error } = await sb().from("aduan").insert({ data: d, no_staff: d.no || null });
    setKirim(false);
    if (error) { setErr("Gagal mengirim. Periksa koneksi internet lalu coba lagi."); return; }
    try { localStorage.setItem("sbtp-adu", String(Date.now())); } catch {}
    setOk(true);
  }

  return (
    <>
      <Band>
        <div className="hero">
          <div className="slogan">Suara anggota</div>
          <h1>Kirim keluhan ke pengurus</h1>
          <p>Keluhan hanya dibaca pengurus SBTP-FSBI dan tidak ditampilkan ke umum.</p>
        </div>
      </Band>
      <main className="page" style={{ maxWidth: 720 }}>
        {!siap ? (
          <section className="card"><p className="hint">Memuat…</p></section>
        ) : ok ? (
          <section className="card">
            <h2>Terima kasih, keluhan sudah diterima</h2>
            <p className="lead">Pengurus akan menindaklanjuti dan menghubungi bila perlu.{diri ? " Status keluhan bisa dipantau di halaman anggota." : ""}</p>
            <div className="btns">
              {diri && <Link className="btn p" href="/anggota">Lihat status</Link>}
              <button className="btn" onClick={() => setOk(false)}>Kirim keluhan lain</button>
            </div>
          </section>
        ) : (
          <form className="card form" onSubmit={onSubmit} autoComplete="off">
            {err && <div className="err">{err}</div>}
            {diri ? (
              <div className="todo"><span className="tx small">Dikirim sebagai <b>{diri.nama}</b> · {diri.no_staff} · {diri.dept}</span></div>
            ) : null}
            <label className="check"><input type="checkbox" className="chk" checked={anonim} onChange={(e) => setAnonim(e.target.checked)} /> Kirim tanpa nama</label>
            {!anonim && !diri && (
              <div className="two">
                <div className="fld"><label className="f" htmlFor="nama">Nama lengkap *</label><input id="nama" name="nama" maxLength={100} /></div>
                <div className="fld"><label className="f" htmlFor="no">No. staff</label><input id="no" name="no" maxLength={30} inputMode="numeric" /></div>
              </div>
            )}
            <div className="two">
              {!diri && <div className="fld"><label className="f" htmlFor="dept">Departemen *</label><input id="dept" name="dept" maxLength={100} /></div>}
              {!anonim && <div className="fld"><label className="f" htmlFor="wa">No. WA (untuk dihubungi)</label><input id="wa" name="wa" inputMode="tel" maxLength={20} defaultValue={diri?.telp || ""} /></div>}
            </div>
            <div className="fld"><label className="f" htmlFor="kat">Kategori</label><select id="kat" name="kat" defaultValue="Lainnya">{KAT.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="fld"><label className="f" htmlFor="judul">Judul singkat *</label><input id="judul" name="judul" maxLength={150} placeholder="cth. Lembur hari Minggu tidak dibayar" /></div>
            <div className="fld"><label className="f" htmlFor="kro">Ceritakan kejadiannya *</label><textarea id="kro" name="kro" maxLength={4000} placeholder="Kapan, di mana, siapa yang terlibat, apa yang terjadi" /></div>
            <div className="fld"><label className="f" htmlFor="tun">Harapan Anda</label><textarea id="tun" name="tun" maxLength={2000} style={{ minHeight: 80 }} /></div>
            <input name="hp_x" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
            <button className="btn p full" disabled={kirim}>{kirim ? <><span className="spin" />Mengirim…</> : "Kirim keluhan"}</button>
          </form>
        )}
      </main>
      <NavPublik />
    </>
  );
}
