"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { KataSandi } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { emailAnggota } from "@/lib/types";
import { catatLogin } from "@/lib/lacak";

// cek keanggotaan aktif; keluarkan (signOut) bila non-aktif. null/error (mis. migrasi belum jalan) dianggap boleh agar tak salah blok.
async function cekAktif() {
  const { data, error } = await sb().rpc("akun_aktif");
  if (!error && data === false) { await sb().auth.signOut(); return false; }
  return true;
}

async function arahkan(router: ReturnType<typeof useRouter>) {
  const { data: { user } } = await sb().auth.getUser();
  if (!user) return;
  if (!(await cekAktif())) { router.refresh(); return; } // sesi non-aktif: sudah dikeluarkan
  const { data } = await sb().from("pengguna").select("peran").eq("user_id", user.id).maybeSingle();
  const ke = new URLSearchParams(location.search).get("ke") || "";
  router.replace(/^\/(?!\/)/.test(ke) ? ke : data?.peran === "pengurus" ? "/p" : "/anggota");
  router.refresh();
}

const koneksi = "🌐 Periksa koneksi internet Anda.";
const format = "⚠️ Format nomor staf tidak sesuai.";
const aktivasi = "🟡 Nomor staf belum melakukan aktivasi. Silakan melakukan aktivasi akun terlebih dahulu.";
const sandi = "🔴 Kata sandi salah. Koreksi kata sandi atau reset password.";

export default function Masuk() {
  const router = useRouter();
  const [mode, setMode] = useState<"anggota" | "pengurus">("anggota");
  const [proses, setProses] = useState(false);
  const [err, setErr] = useState("");
  const [cek, setCek] = useState("");
  function bersihkan() { setErr(""); setCek(""); }

  async function periksa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (proses || !cek) return;
    const f = new FormData(e.currentTarget);
    setProses(true);
    try {
      const r = await fetch("/api/reset", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tahap: "cek-login", no: cek, nik: f.get("nik"), lahir: f.get("lahir") }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok || typeof data?.terdaftar !== "boolean") {
        setErr(data?.error || "Pemeriksaan gagal. Coba lagi nanti.");
        return;
      }
      setCek("");
      setErr(data.terdaftar ? sandi : aktivasi);
    } catch { setErr(koneksi); }
    finally { setProses(false); }
  }

  useEffect(() => {
    const pulihkan = () => { void arahkan(router); };
    pulihkan();
    window.addEventListener("online", pulihkan);
    return () => window.removeEventListener("online", pulihkan);
  }, [router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (proses) return;
    bersihkan();
    const f = new FormData(e.currentTarget);
    const id = String(f.get("id") || "").trim();
    if (mode === "anggota" && !/^\d{1,20}$/.test(id)) { setErr(format); return; }
    const email = mode === "anggota" ? emailAnggota(id) : id;
    setProses(true);
    try {
      const { error } = await sb().auth.signInWithPassword({ email, password: String(f.get("pw")) });
      if (error) {
        if (/fetch|network|offline|timed? ?out|load failed/i.test(error.message) || !navigator.onLine) setErr(koneksi);
        else if (error.status === 429) setErr("Terlalu banyak percobaan. Silakan coba lagi nanti.");
        else if (mode === "pengurus") setErr("Email atau kata sandi salah.");
        else if (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message)) {
          setCek(id);
          setErr("Masuk gagal. Periksa nomor staf dan kata sandi atau cek penyebabnya di bawah.");
        } else setErr("Layanan masuk belum tersedia. Coba lagi nanti.");
        return;
      }
    } catch { setErr(koneksi); return; }
    finally { setProses(false); }
    if (!(await cekAktif())) {
      setErr("Akun Anda berstatus tidak aktif atau bukan anggota serikat, jadi tidak bisa masuk. Hubungi pengurus.");
      return;
    }
    catatLogin();
    await arahkan(router);
  }

  return (
    <>
      <Band kanan={<span />}>
        <div className="hero"><h1>Masuk</h1><p>Anggota masuk dengan No. Staff (No. ID Card). Pengurus masuk dengan email.</p></div>
      </Band>
      <main className="page" style={{ maxWidth: 460 }}>
        <form className="card form" onSubmit={onSubmit}>
          <div className="chips" role="tablist">
            <button type="button" role="tab" aria-selected={mode === "anggota"} className={"chip" + (mode === "anggota" ? " on" : "")} disabled={proses} onClick={() => { bersihkan(); setMode("anggota"); }}>Anggota</button>
            <button type="button" role="tab" aria-selected={mode === "pengurus"} className={"chip" + (mode === "pengurus" ? " on" : "")} disabled={proses} onClick={() => { bersihkan(); setMode("pengurus"); }}>Pengurus</button>
          </div>
          {err && <div className="err" role="alert">{err}
            {err === aktivasi && <p><Link href="/aktivasi"><u>Aktivasi akun</u></Link></p>}
            {err === sandi && <p><Link href="/lupa"><u>Reset password</u></Link></p>}
          </div>}
          <div className="fld">
            <label className="f" htmlFor="id">{mode === "anggota" ? "No. Staff (No. ID Card)" : "Email"}</label>
            <input id="id" name="id" key={mode} readOnly={proses} onChange={bersihkan} required={mode === "pengurus"} type={mode === "anggota" ? "text" : "email"} inputMode={mode === "anggota" ? "numeric" : "email"} autoComplete="username" />
          </div>
          <div className="fld"><label className="f" htmlFor="pw">Kata sandi</label><KataSandi id="pw" name="pw" required autoComplete="current-password" /></div>
          <button className="btn p full" disabled={proses}>{proses ? <><span className="spin" />Masuk…</> : "Masuk"}</button>
          {mode === "anggota" && (
            <p className="hint"><b>Belum punya akun?</b> <Link href="/aktivasi"><b>Aktivasi dengan No. Staff + NIK KTP</b></Link>. Lupa kata sandi? <Link href="/lupa"><b>Reset lewat email</b></Link>.</p>
          )}
        </form>
        {cek && <details className="card" style={{marginTop:12}}>
          <summary style={{cursor:"pointer"}}>Cek penyebab gagal masuk</summary>
          <form className="form" onSubmit={periksa} autoComplete="off">
            <p className="hint">Verifikasi identitas untuk memeriksa aktivasi nomor staf {cek}. Pemeriksaan ini tidak mengubah kata sandi.</p>
            <label className="fld">NIK KTP<input name="nik" inputMode="numeric" required pattern="[0-9]{16}" maxLength={16} placeholder="16 angka" /></label>
            <label className="fld">Tanggal lahir<input name="lahir" type="date" required /></label>
            <button className="btn p full" disabled={proses}>{proses ? "Memeriksa…" : "Cek penyebab"}</button>
          </form>
        </details>}
      </main>
      <NavPublik />
    </>
  );
}
