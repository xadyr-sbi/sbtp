"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase/client";

type Komentar = { id: string; user_id: string; nama: string; isi: string; dibuat: string };

function ambilToken(): string {
  try {
    let t = localStorage.getItem("reaksi_token");
    if (!t) {
      t = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, "");
      localStorage.setItem("reaksi_token", t);
    }
    return t;
  } catch {
    return "tetamu" + Math.random().toString(36).slice(2, 12);
  }
}

function lalu(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "baru saja";
  const m = Math.floor(s / 60); if (m < 60) return m + " menit lalu";
  const j = Math.floor(m / 60); if (j < 24) return j + " jam lalu";
  const h = Math.floor(j / 24); if (h < 7) return h + " hari lalu";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

const WARNA = ["#1f6f54", "#8a5a1f", "#6b4a8a", "#1f5a8a", "#8a3a3a", "#4a6b1f", "#8a1f6b"];
function warnaNama(n: string): string {
  let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return WARNA[h % WARNA.length];
}
function inisial(n: string): string { return (n.trim()[0] || "?").toUpperCase(); }

export default function BeritaInteraksi({ beritaId, ke }: { beritaId: string; ke: string }) {
  const [suka, setSuka] = useState(0);
  const [tidak, setTidak] = useState(0);
  const [saya, setSaya] = useState(0); // -1, 0, 1
  const [komentar, setKomentar] = useState<Komentar[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [pengurus, setPengurus] = useState(false);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [muat, setMuat] = useState(true);
  const tokenRef = useRef<string>("");

  const muatReaksi = useCallback(async () => {
    const { data } = await sb().rpc("reaksi_ringkas", { p_berita: beritaId, p_token: tokenRef.current });
    const r = Array.isArray(data) ? data[0] : data;
    if (r) { setSuka(Number(r.suka) || 0); setTidak(Number(r.tidak) || 0); setSaya(Number(r.saya) || 0); }
  }, [beritaId]);

  const muatKomentar = useCallback(async () => {
    const { data } = await sb()
      .from("berita_komentar").select("id,user_id,nama,isi,dibuat")
      .eq("berita_id", beritaId).order("dibuat", { ascending: true });
    setKomentar((data as Komentar[]) || []);
  }, [beritaId]);

  useEffect(() => {
    tokenRef.current = ambilToken();
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      setUid(user?.id || null);
      if (user) {
        const { data: p } = await sb().from("pengguna").select("peran").eq("user_id", user.id).maybeSingle();
        setPengurus(p?.peran === "pengurus");
      }
      await Promise.all([muatReaksi(), muatKomentar()]);
      setMuat(false);
    })();
  }, [muatReaksi, muatKomentar]);

  async function beri(n: number) {
    const baru = saya === n ? 0 : n;
    const pSuka = suka, pTidak = tidak, pSaya = saya;
    setSuka((c) => c - (pSaya === 1 ? 1 : 0) + (baru === 1 ? 1 : 0));
    setTidak((c) => c - (pSaya === -1 ? 1 : 0) + (baru === -1 ? 1 : 0));
    setSaya(baru);
    const { error } = await sb().rpc("reaksi_set", { p_berita: beritaId, p_token: tokenRef.current, p_nilai: baru });
    if (error) { setSuka(pSuka); setTidak(pTidak); setSaya(pSaya); } else muatReaksi();
  }

  async function kirim() {
    const t = teks.trim();
    if (!t || sibuk) return;
    setSibuk(true);
    const { error } = await sb().rpc("komentar_kirim", { p_berita: beritaId, p_isi: t });
    setSibuk(false);
    if (!error) { setTeks(""); muatKomentar(); } else alert("Komentar gagal dikirim. Coba lagi.");
  }

  async function hapus(id: string) {
    if (!confirm("Hapus komentar ini?")) return;
    const { error } = await sb().from("berita_komentar").delete().eq("id", id);
    if (!error) setKomentar((c) => c.filter((k) => k.id !== id));
  }

  return (
    <section className="interaksi">
      <h3 className="ih">Suka berita ini?</h3>
      <div className="reaksi">
        <button className={"rbtn" + (saya === 1 ? " on" : "")} onClick={() => beri(1)} aria-pressed={saya === 1}>
          👍 Suka{suka ? <span className="n"> · {suka}</span> : null}
        </button>
        <button className={"rbtn" + (saya === -1 ? " on" : "")} onClick={() => beri(-1)} aria-pressed={saya === -1}>
          👎 Tidak{tidak ? <span className="n"> · {tidak}</span> : null}
        </button>
      </div>

      <div className="ihr" />
      <h3 className="ih">💬 Komentar{komentar.length ? ` (${komentar.length})` : ""}</h3>

      {uid ? (
        <div className="kbox">
          <textarea className="kinp" rows={2} maxLength={2000} placeholder="Tulis komentar…"
            value={teks} onChange={(e) => setTeks(e.target.value)} />
          <button className="kirim" onClick={kirim} disabled={sibuk || !teks.trim()}>{sibuk ? "…" : "Kirim"}</button>
        </div>
      ) : (
        <Link href={`/masuk?ke=${encodeURIComponent(ke)}`} className="kmasuk">Masuk untuk berkomentar →</Link>
      )}

      {muat ? (
        <p className="kempty">Memuat…</p>
      ) : komentar.length === 0 ? (
        <p className="kempty">Belum ada komentar. Jadilah yang pertama!</p>
      ) : (
        <div className="klist">
          {komentar.map((k) => (
            <div className="km" key={k.id}>
              <div className="kav" style={{ background: warnaNama(k.nama) }}>{inisial(k.nama)}</div>
              <div className="kb">
                <div className="kh">
                  <b>{k.nama}</b><span className="w">{lalu(k.dibuat)}</span>
                  {(pengurus || uid === k.user_id) && (
                    <button className="khapus" onClick={() => hapus(k.id)} aria-label="Hapus komentar">✕</button>
                  )}
                </div>
                <div className="kt">{k.isi}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
