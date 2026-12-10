"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";
import { catatLogin } from "@/lib/lacak";

export default function Lupa() {
  const router = useRouter();
  const [tahap, setTahap] = useState<"minta" | "kode">("minta");
  const [no, setNo] = useState("");
  const [nik, setNik] = useState("");
  const [lahir, setLahir] = useState("");
  const [email, setEmail] = useState("");
  const [kode, setKode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [emailTutup, setEmailTutup] = useState("");
  const [proses, setProses] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  async function minta(e?: React.FormEvent) {
    e?.preventDefault();
    setErr(""); setInfo("");
    setProses(true);
    try {
      const r = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "minta", no: no.trim(), nik: nik.trim(), lahir, email: email.trim() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Gagal mengirim kode.");
      setEmailTutup(d.email || email);
      setTahap("kode");
    } catch (x) { setErr((x as Error).message); }
    finally { setProses(false); }
  }

  async function ganti(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setInfo("");
    if (pw !== pw2) { setErr("Kata sandi dan ulangan tidak sama."); return; }
    setProses(true);
    try {
      const r = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "ganti", no: no.trim(), kode: kode.trim(), password: pw }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Gagal mengganti kata sandi.");
      const { error } = await sb().auth.signInWithPassword({ email: d.email, password: pw });
      if (error) throw error;
      catatLogin();
      router.replace("/anggota");
      router.refresh();
    } catch (x) { setErr((x as Error).message); }
    finally { setProses(false); }
  }

  async function kirimUlang() {
    setKode("");
    await minta();
    if (!err) setInfo("Kode baru telah dikirim.");
  }

  return (
    <>
      <Band>
        <div className="hero">
          <h1>Lupa kata sandi</h1>
          <p>{tahap === "minta" ? "Khusus anggota. Isi data Anda — kode dikirim ke email." : `Masukkan kode yang dikirim ke ${emailTutup}, lalu buat kata sandi baru.`}</p>
        </div>
      </Band>
      <main className="page" style={{ maxWidth: 460 }}>
        {tahap === "minta" ? (
          <form className="card form" onSubmit={minta} autoComplete="off">
            {err && <div className="err">{err}</div>}
            <div className="fld"><label className="f" htmlFor="no">No. Staff</label><input id="no" value={no} onChange={(e) => setNo(e.target.value)} required inputMode="numeric" /></div>
            <div className="fld"><label className="f" htmlFor="nik">NIK KTP (16 angka)</label><input id="nik" value={nik} onChange={(e) => setNik(e.target.value)} required inputMode="numeric" maxLength={20} /></div>
            <div className="fld"><label className="f" htmlFor="lahir">Tanggal lahir</label><input id="lahir" type="date" value={lahir} onChange={(e) => setLahir(e.target.value)} required /></div>
            <div className="fld"><label className="f" htmlFor="email">Email untuk menerima kode</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required inputMode="email" placeholder="nama@gmail.com" /></div>
            <button className="btn p full" disabled={proses}>{proses ? <><span className="spin" />Mengirim…</> : "Kirim kode"}</button>
            <p className="hint">Data dicocokkan dengan data karyawan serikat. Bila cocok, kode 6 digit dikirim ke email Anda.</p>
          </form>
        ) : (
          <form className="card form" onSubmit={ganti} autoComplete="off">
            {err && <div className="err">{err}</div>}
            {info && <div className="hint" style={{ color: "#1a7f37", fontWeight: 600, margin: 0 }}>{info}</div>}
            <div className="fld"><label className="f" htmlFor="kode">Kode verifikasi (6 digit)</label><input id="kode" value={kode} onChange={(e) => setKode(e.target.value)} required inputMode="numeric" maxLength={6} style={{ letterSpacing: ".4em", fontWeight: 700, textAlign: "center" }} /></div>
            <div className="fld"><label className="f" htmlFor="pw">Kata sandi baru (min. 8 karakter)</label><input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} autoComplete="new-password" /></div>
            <div className="fld"><label className="f" htmlFor="pw2">Ulangi kata sandi baru</label><input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={8} autoComplete="new-password" /></div>
            <button className="btn p full" disabled={proses}>{proses ? <><span className="spin" />Menyimpan…</> : "Simpan kata sandi baru"}</button>
            <button type="button" className="btn full" onClick={kirimUlang} disabled={proses}>Kirim ulang kode</button>
            <button type="button" className="btn full" onClick={() => { setTahap("minta"); setErr(""); setInfo(""); }}>Ubah data</button>
          </form>
        )}
        <p className="hint" style={{ textAlign: "center" }}>Ingat kata sandi? <Link href="/masuk"><b>Masuk</b></Link></p>
      </main>
      <NavPublik />
    </>
  );
}
