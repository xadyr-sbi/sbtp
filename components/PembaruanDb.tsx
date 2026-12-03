"use client";

import { useEffect, useState } from "react";
import { toast } from "./ui";

type St = { siap: boolean; belum: { nama: string; ket: string }[]; terpasang?: number; pesan?: string; error?: string };

export function useStatusDb() {
  const [st, setSt] = useState<St | null>(null);
  const muat = () => fetch("/api/migrasi").then((r) => r.json()).then(setSt).catch(() => setSt(null));
  useEffect(() => { muat(); }, []);
  return { st, muat };
}

/** Kartu di Pengaturan */
export default function PembaruanDb() {
  const { st, muat } = useStatusDb();
  const [sibuk, setSibuk] = useState(false);
  async function pasang() {
    setSibuk(true);
    const r = await fetch("/api/migrasi", { method: "POST" });
    const d = await r.json();
    setSibuk(false);
    if (!r.ok) { toast("Gagal: " + d.error); return; }
    toast(d.dipasang ? `${d.dipasang} pembaruan dipasang.` : "Database sudah terbaru.");
    muat();
  }
  return (
    <section className="card">
      <h2>Database</h2>
      {!st ? <div className="memuat"><span className="spin" />Memeriksa…</div> : st.error ? <div className="err">{st.error}</div> : !st.siap ? (
        <div className="warn">{st.pesan}</div>
      ) : st.belum.length ? (
        <>
          <div className="warn">Ada {st.belum.length} pembaruan database: {st.belum.map((b) => b.ket).join("; ")}</div>
          <button className="btn p" onClick={pasang} disabled={sibuk}>{sibuk ? <><span className="spin" />Memasang…</> : "Perbarui database"}</button>
        </>
      ) : (
        <div className="okmsg">Database sudah terbaru. Tidak perlu membuka Supabase.</div>
      )}
      <p className="hint">Bila ada fitur baru yang butuh perubahan database, tombol pembaruan muncul di sini dan di beranda pengurus.</p>
    </section>
  );
}

/** Pemberitahuan kecil di beranda pengurus */
export function BannerDb() {
  const { st } = useStatusDb();
  if (!st || st.error || (st.siap && !st.belum.length)) return null;
  return (
    <a href="/p/pengaturan#database" className="todo r" style={{ textDecoration: "none", color: "inherit" }}>
      <span className="dot" style={{ background: "var(--red)" }} />
      <span className="small"><b>{st.siap ? "Ada pembaruan database" : "Pasang mesin pembaruan database"}</b><br /><span className="mut">{st.siap ? "Ketuk lalu tekan Perbarui database" : "Sekali saja lewat Supabase"}</span></span>
    </a>
  );
}
