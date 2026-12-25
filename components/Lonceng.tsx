"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TombolNotif } from "./TombolNotif";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase/client";
import { waktuRelatif } from "@/lib/berita";
import { Ikon, toast } from "./ui";

type N = { id: number; created_at: string; jenis: string; judul: string; isi: string | null; tautan: string | null };
const IKON: Record<string, { n: string; c: string }> = {
  berita: { n: "news", c: "" }, bacaan: { n: "book", c: "" }, keuangan: { n: "money", c: " y" },
  keluhan: { n: "chat", c: " r" }, aduan: { n: "chat", c: " r" },
};
const ms = (s?: string | null) => (s ? Date.parse(s) : 0);
const TUJUH_HARI = 7 * 864e5;

/** Lonceng notifikasi untuk anggota & pengurus yang login. */
export function Lonceng({ noStaff }: { noStaff?: string | null }) {
  const router = useRouter();
  const [L, setL] = useState<N[]>([]);
  const [terakhir, setTerakhir] = useState(0);
  const [sejak, setSejak] = useState(0); // batas "baru" saat panel dibuka
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(false);
  const maxId = useRef(0);
  const awal = useRef(true);
  const ref = useRef<HTMLDivElement>(null);

  const muat = useCallback(async () => {
    const s = sb();
    const [n, d] = await Promise.all([
      s.from("notifikasi").select("id,created_at,jenis,judul,isi,tautan").order("created_at", { ascending: false }).limit(30),
      s.from("notif_dibaca").select("terakhir").maybeSingle(),
    ]);
    if (n.error) { setAktif(false); return; } // pembaruan database belum dipasang
    setAktif(true);
    const rows = (n.data as N[]) || [];
    const t = d.data?.terakhir ? ms(d.data.terakhir) : Date.now() - TUJUH_HARI;
    setTerakhir(t);
    if (!awal.current) {
      const baru = rows.filter((r) => r.id > maxId.current && ms(r.created_at) > t);
      if (baru.length) toast(`🔔 ${baru[0].judul}${baru[0].isi ? ": " + baru[0].isi : ""}`);
    }
    awal.current = false;
    maxId.current = rows.reduce((m, r) => Math.max(m, r.id), maxId.current);
    setL(rows);
  }, []);

  useEffect(() => {
    void muat();
    const iv = setInterval(() => { if (document.visibilityState === "visible") void muat(); }, 60_000);
    const lihat = () => { if (document.visibilityState === "visible") void muat(); };
    document.addEventListener("visibilitychange", lihat);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", lihat); };
  }, [muat]);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", tutup); document.removeEventListener("keydown", esc); };
  }, [buka]);

  const belum = L.filter((r) => ms(r.created_at) > terakhir).length;

  async function bukaTutup() {
    const jadi = !buka;
    setBuka(jadi);
    if (!jadi || !L.length) return;
    setSejak(terakhir);
    const terbaru = L[0].created_at;
    if (ms(terbaru) > terakhir) {
      setTerakhir(ms(terbaru));
      const { data: { session } } = await sb().auth.getSession();
      if (session) await sb().from("notif_dibaca").upsert({ user_id: session.user.id, terakhir: terbaru }, { onConflict: "user_id" });
    }
  }


  return (
    <div className="lonceng" ref={ref}>
      <button className="lonceng-btn" aria-label={belum ? `Notifikasi, ${belum} belum dibaca` : "Notifikasi"} aria-haspopup="dialog" aria-expanded={buka} onClick={() => void bukaTutup()}>
        <Ikon n="bell" s={22} />
        {belum > 0 && <span className="lonceng-n" aria-hidden="true">{belum > 9 ? "9+" : belum}</span>}
      </button>
      <div className="lonceng-panel" role="dialog" aria-label="Notifikasi" style={{display: buka ? "flex" : "none", overflowY: "auto"}}>
          <div className="lonceng-hd">
            <b>Notifikasi</b>
            <button className="lonceng-x" onClick={() => setBuka(false)} aria-label="Tutup">✕</button>
          </div>
          <TombolNotif noStaff={noStaff} panel={buka} />
          {!aktif ? <p className="empty" style={{margin:12}}>Daftar notifikasi belum tersedia.</p> : L.length === 0 ? (
            <p className="empty" style={{ margin: 12 }}>Belum ada notifikasi. Update terbaru akan muncul di sini.</p>
          ) : (
            <div className="lonceng-list" style={{flexShrink:0}}>
              {L.map((r) => {
                const baru = ms(r.created_at) > sejak;
                const ik = IKON[r.jenis] || IKON.berita;
                return (
                  <button key={r.id} className={"lonceng-it" + (baru ? " baru" : "")} onClick={() => { setBuka(false); if (r.tautan) router.push(r.tautan); }}>
                    <span className={"ico" + ik.c}><Ikon n={ik.n} s={18} /></span>
                    <span className="tx">
                      <b>{r.judul}</b>
                      {r.isi && <small>{r.isi}</small>}
                      <small className="wkt">{waktuRelatif(r.created_at)}</small>
                    </span>
                    {baru && <span className="lonceng-titik" aria-label="baru" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
    </div>
  );
}
