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

export default function Masuk() {
  const router = useRouter();
  const [mode, setMode] = useState<"anggota" | "pengurus">("anggota");
  const [proses, setProses] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { arahkan(router); }, [router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const id = String(f.get("id") || "").trim();
    const email = mode === "anggota" ? emailAnggota(id) : id;
    setProses(true);
    const { error } = await sb().auth.signInWithPassword({ email, password: String(f.get("pw")) });
    setProses(false);
    if (error) {
      setErr(/fetch|network/i.test(error.message) ? "Tidak bisa menghubungi server. Periksa internet." : mode === "anggota" ? "No. Staff atau kata sandi salah. Belum punya akun? Aktivasi dulu." : "Email atau kata sandi salah.");
      return;
    }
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
            <button type="button" role="tab" aria-selected={mode === "anggota"} className={"chip" + (mode === "anggota" ? " on" : "")} onClick={() => setMode("anggota")}>Anggota</button>
            <button type="button" role="tab" aria-selected={mode === "pengurus"} className={"chip" + (mode === "pengurus" ? " on" : "")} onClick={() => setMode("pengurus")}>Pengurus</button>
          </div>
          {err && <div className="err">{err}</div>}
          <div className="fld">
            <label className="f" htmlFor="id">{mode === "anggota" ? "No. Staff (No. ID Card)" : "Email"}</label>
            <input id="id" name="id" key={mode} required type={mode === "anggota" ? "text" : "email"} inputMode={mode === "anggota" ? "numeric" : "email"} autoComplete="username" />
          </div>
          <div className="fld"><label className="f" htmlFor="pw">Kata sandi</label><KataSandi id="pw" name="pw" required autoComplete="current-password" /></div>
          <button className="btn p full" disabled={proses}>{proses ? <><span className="spin" />Masuk…</> : "Masuk"}</button>
          {mode === "anggota" && (
            <p className="hint"><b>Belum punya akun?</b> <Link href="/aktivasi"><b>Aktivasi dengan No. Staff + NIK KTP</b></Link>. Lupa kata sandi? <Link href="/lupa"><b>Reset lewat email</b></Link>.</p>
          )}
        </form>
      </main>
      <NavPublik />
    </>
  );
}
