"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "./ui";

type St = { siap: boolean; belum: { nama: string; ket: string }[]; terpasang?: number; pesan?: string; error?: string };

export function useStatusDb() {
  const [st, setSt] = useState<St | null>(null);
  const muat = useCallback(async () => {
    setSt(null);
    try {
      const r = await fetch("/api/migrasi", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok || typeof data.siap !== "boolean" || !Array.isArray(data.belum)) {
        throw new Error(data.error || "Status database tidak tersedia.");
      }
      setSt(data);
    } catch (e) {
      setSt({ siap: false, belum: [], error: "Gagal memeriksa database. " + (e as Error).message });
    }
  }, []);
  useEffect(() => {
    void muat();
  }, [muat]);
  return { st, muat };
}

/** Panel dan ringkasan di Pengaturan berbagi satu hasil pemeriksaan. */
export default function PembaruanDb({ st, muat }: ReturnType<typeof useStatusDb>) {
  const [sibuk, setSibuk] = useState(false);
  async function pasang() {
    setSibuk(true);
    try {
      const r = await fetch("/api/migrasi", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Pembaruan gagal.");
      toast(d.dipasang ? `${d.dipasang} pembaruan dipasang.` : "Database sudah terbaru.");
    } catch (e) {
      toast("Gagal: " + (e as Error).message);
    } finally {
      await muat();
      setSibuk(false);
    }
  }
  return (
    <section className="card">
      <h2>Pembaruan database</h2>
      {!st ? (
        <div className="memuat">
          <span className="spin" />
          Memeriksa…
        </div>
      ) : st.error ? (
        <div className="err">{st.error}</div>
      ) : !st.siap ? (
        <div className="warn">{st.pesan}</div>
      ) : st.belum.length ? (
        <>
          <div className="warn">Ada {st.belum.length} pembaruan database</div>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {st.belum.map((b) => (
              <li key={b.nama}>{b.ket}</li>
            ))}
          </ul>
          <button className="btn p" onClick={pasang} disabled={sibuk}>
            {sibuk ? (
              <>
                <span className="spin" />
                Memasang…
              </>
            ) : (
              "Perbarui database"
            )}
          </button>
        </>
      ) : (
        <div className="okmsg">Database sudah terbaru. Tidak perlu membuka Supabase.</div>
      )}
      <button className="btn" onClick={muat} disabled={!st || sibuk}>
        Cek pembaruan
      </button>
      <p className="hint">Pemberitahuan pembaruan juga muncul di beranda pengurus.</p>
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
      <span className="small">
        <b>{st.siap ? "Ada pembaruan database" : "Pasang mesin pembaruan database"}</b>
        <br />
        <span className="mut">{st.siap ? "Ketuk lalu tekan Perbarui database" : "Sekali saja lewat Supabase"}</span>
      </span>
    </a>
  );
}
