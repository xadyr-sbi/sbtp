"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase/client";
import { Ikon, toast } from "./ui";
import { Lonceng } from "./Lonceng";

export type Akun = { peran: "pengurus" | "anggota" | null; nama: string; no: string | null } | null;

let cache: Akun | undefined;
const subs = new Set<(a: Akun) => void>();

async function muatAkun(): Promise<Akun> {
  const { data: { user }, error } = await sb().auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  if (!user) return null;
  const { data, error: profil } = await sb().from("pengguna").select("peran,nama,no_staff").eq("user_id", user.id).maybeSingle();
  if (profil) throw profil;
  return { peran: (data?.peran as "pengurus" | "anggota") ?? null, nama: data?.nama || user.email?.split("@")[0] || "Akun", no: data?.no_staff ?? null };
}

export function useAkun() {
  const [a, setA] = useState<Akun | undefined>(cache);
  useEffect(() => {
    subs.add(setA);
    let versi = 0;
    let timer: ReturnType<typeof setTimeout>;
    function perbarui() {
      const v = ++versi;
      clearTimeout(timer);
      // Jalankan di luar callback auth agar pembaruan token tidak saling menunggu.
      timer = setTimeout(async () => {
        try {
          const nilai = await muatAkun();
          if (v !== versi) return;
          cache = nilai;
          subs.forEach(f => f(nilai));
        } catch {
          if (v === versi && cache === undefined) setA(null);
        }
      }, 0);
    }
    const { data } = sb().auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_OUT") {
        versi++;
        clearTimeout(timer);
        cache = null;
        subs.forEach(f => f(null));
      } else if (ev === "INITIAL_SESSION" || ev === "SIGNED_IN" || ev === "TOKEN_REFRESHED") {
        perbarui();
      }
    });
    window.addEventListener("online", perbarui);
    return () => {
      versi++;
      clearTimeout(timer);
      window.removeEventListener("online", perbarui);
      subs.delete(setA);
      data.subscription.unsubscribe();
    };
  }, []);
  return a;
}

export const rumahAkun = (a: Akun) => (a?.peran === "pengurus" ? "/p" : "/anggota");

/** Satu tombol di kanan atas: "Masuk" bila belum login, menu akun bila sudah. */
export function TombolAkun() {
  const a = useAkun();
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", tutup); document.removeEventListener("keydown", esc); };
  }, [buka]);

  async function keluar() {
    setBuka(false);
    const { error } = await sb().auth.signOut({ scope: a?.peran === "pengurus" ? "global" : "local" });
    if (error) { toast("Belum berhasil keluar. Periksa koneksi lalu coba lagi."); return; }
    cache = null;
    router.replace("/");
    router.refresh();
  }

  if (a === undefined) return <span style={{ width: 44, height: 44 }} />;
  if (!a) return <Link href="/masuk" className="pill-btn"><Ikon n="user" s={18} />Masuk</Link>;

  const depan = a.nama.split(" ")[0];
  return (
    <div className="akun-grup">
    {a.peran && <Lonceng noStaff={a.peran === "anggota" ? a.no : null} />}
    <div className="akun" ref={ref}>
      <button className="akun-btn" aria-haspopup="menu" aria-expanded={buka} onClick={() => setBuka(!buka)}>
        <span className="akun-av">{depan.slice(0, 1).toUpperCase()}</span>
        <span className="akun-nm">{depan}</span>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {buka && (
        <div className="akun-menu" role="menu">
          <div className="akun-hd"><b>{a.nama}</b><span>{a.peran === "pengurus" ? "Pengurus" : a.no ? `Anggota · ${a.no}` : "Anggota"}</span></div>
          {a.peran === "pengurus" ? (
            <>
              <Link role="menuitem" href="/p" onClick={() => setBuka(false)}><Ikon n="home" s={18} />Dashboard pengurus</Link>
              <Link role="menuitem" href="/p/pengaturan" onClick={() => setBuka(false)}><Ikon n="gear" s={18} />Pengaturan</Link>
            </>
          ) : (
            <>
              <Link role="menuitem" href="/anggota" onClick={() => setBuka(false)}><Ikon n="card" s={18} />KTA saya</Link>
              <Link role="menuitem" href="/anggota#profil" onClick={() => setBuka(false)}><Ikon n="user" s={18} />Profil saya</Link>
              <Link role="menuitem" href="/anggota#keluhan" onClick={() => setBuka(false)}><Ikon n="chat" s={18} />Keluhan saya</Link>
            </>
          )}
          <Link role="menuitem" href="/" onClick={() => setBuka(false)}><Ikon n="book" s={18} />Halaman umum</Link>
          <button role="menuitem" className="akun-out" onClick={keluar}><Ikon n="out" s={18} />Keluar</button>
        </div>
      )}
    </div>
    </div>
  );
}
