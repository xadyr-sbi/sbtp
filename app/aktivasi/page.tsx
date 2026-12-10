"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";
import { catatLogin } from "@/lib/lacak";

export default function Aktivasi() {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [err, setErr] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) || "").trim();
    if (g("pw") !== g("pw2")) { setErr("Kata sandi dan ulangan tidak sama."); return; }
    setProses(true);
    try {
      const body = { no: g("no"), password: g("pw"), nik: g("nik") };
      const r = await fetch("/api/aktivasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Aktivasi gagal.");
      const { error } = await sb().auth.signInWithPassword({ email: d.email, password: g("pw") });
      if (error) throw error;
      catatLogin();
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
      <Band>
        <div className="hero">
          <h1>Aktivasi akun anggota</h1>
          <p>Sekali saja: cocokkan No. Staff dan NIK KTP, lalu buat kata sandi sendiri.</p>
        </div>
      </Band>
      <main className="page" style={{ maxWidth: 460 }}>
        <form className="card form" onSubmit={onSubmit} autoComplete="off">
          {err && <div className="err">{err}</div>}
          <div className="fld"><label className="f" htmlFor="no">No. Staff</label><input id="no" name="no" required inputMode="numeric" /></div>
          <div className="fld"><label className="f" htmlFor="nik">NIK KTP (16 angka)</label><input id="nik" name="nik" required inputMode="numeric" maxLength={20} /></div>
          <div className="fld"><label className="f" htmlFor="pw">Buat kata sandi (min. 8 karakter)</label><input id="pw" name="pw" type="password" required minLength={8} autoComplete="new-password" /></div>
          <div className="fld"><label className="f" htmlFor="pw2">Ulangi kata sandi</label><input id="pw2" name="pw2" type="password" required minLength={8} autoComplete="new-password" /></div>
          <button className="btn p full" disabled={proses}>{proses ? <><span className="spin" />Memproses…</> : "Aktifkan & masuk"}</button>
          <Link className="btn full" href="/lupa" style={{ textAlign: "center" }}>Lupa kata sandi?</Link>
          <p className="hint">Setelah aktif, masuk cukup dengan No. Staff dan kata sandi. NIK hanya dipakai sekali saat aktivasi.</p>
        </form>
      </main>
      <NavPublik />
    </>
  );
}
