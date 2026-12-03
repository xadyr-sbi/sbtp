"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";

export default function Aktivasi() {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [err, setErr] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const no = String(f.get("no") || "").trim(), kode = String(f.get("kode") || "").trim(), pw = String(f.get("pw") || ""), pw2 = String(f.get("pw2") || "");
    if (pw !== pw2) { setErr("Kata sandi dan ulangan tidak sama."); return; }
    setProses(true);
    try {
      const r = await fetch("/api/aktivasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ no, kode, password: pw }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Aktivasi gagal.");
      const { error } = await sb().auth.signInWithPassword({ email: d.email, password: pw });
      if (error) throw error;
      router.replace("/anggota");
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setProses(false);
    }
  }

  return (
    <>
      <Band kanan={<Link href="/masuk" className="pill-btn">Masuk</Link>}>
        <div className="hero"><h1>Aktivasi akun anggota</h1><p>Sekali saja. Kode aktivasi didapat dari pengurus SBTP-FSBI.</p></div>
      </Band>
      <main className="page" style={{ maxWidth: 460 }}>
        <form className="card form" onSubmit={onSubmit} autoComplete="off">
          {err && <div className="err">{err}</div>}
          <div className="fld"><label className="f" htmlFor="no">No. Staff</label><input id="no" name="no" required inputMode="numeric" /></div>
          <div className="fld"><label className="f" htmlFor="kode">Kode aktivasi</label><input id="kode" name="kode" required style={{ textTransform: "uppercase", letterSpacing: ".15em" }} maxLength={12} /></div>
          <div className="fld"><label className="f" htmlFor="pw">Buat kata sandi (min. 6 karakter)</label><input id="pw" name="pw" type="password" required minLength={6} autoComplete="new-password" /></div>
          <div className="fld"><label className="f" htmlFor="pw2">Ulangi kata sandi</label><input id="pw2" name="pw2" type="password" required minLength={6} autoComplete="new-password" /></div>
          <button className="btn p full" disabled={proses}>{proses ? "Memproses…" : "Aktifkan & masuk"}</button>
          <p className="hint">Lupa kata sandi? Minta kode baru ke pengurus lalu aktivasi ulang di halaman ini.</p>
        </form>
      </main>
      <NavPublik />
    </>
  );
}
