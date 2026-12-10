"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";

type Kuis = { id: string; judul: string; waktu_soal: number; aktif_sampai: string | null; hadiah1: string | null; hadiah2: string | null; hadiah3: string | null };
type Soal = { id: string; urutan: number; pertanyaan: string; opsi: { t: string; i: number }[] };
type Skor = { user_id: string; nama: string; poin: number; benar: number };
type Jwb = { soal_id: string; pilih: number; ms: number };
const KEY = ["A", "B", "C", "D"];

export default function KuisPage() {
  const router = useRouter();
  const [fase, setFase] = useState<"muat" | "kosong" | "belum" | "intro" | "main" | "hitung" | "hasil">("muat");
  const [kuis, setKuis] = useState<Kuis | null>(null);
  const [soal, setSoal] = useState<Soal[]>([]);
  const [papan, setPapan] = useState<Skor[]>([]);
  const [uid, setUid] = useState("");
  const [idx, setIdx] = useState(0);
  const [sisaMs, setSisaMs] = useState(0);
  const [pilih, setPilih] = useState(-1);
  const [hasil, setHasil] = useState<{ poin: number; benar: number; rank: number | null } | null>(null);
  const jwbRef = useRef<Jwb[]>([]);
  const t0 = useRef(0);
  const lock = useRef(-1);
  const total = (kuis?.waktu_soal || 20) * 1000;

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/kuis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "main" }) });
      if (r.status === 401) { router.replace("/masuk?ke=/kuis"); return; }
      const d = await r.json();
      setUid(d.uid || "");
      setPapan(d.papan || []);
      if (d.kosong) { setFase("kosong"); return; }
      setKuis(d.kuis);
      if (d.sudah) {
        const rank = (d.papan || []).findIndex((x: Skor) => x.user_id === d.uid) + 1;
        setHasil({ poin: d.skor?.poin ?? 0, benar: d.skor?.benar ?? 0, rank: rank || null });
        setFase("hasil");
      } else if (d.belumAdaSoal) { setFase("belum"); }
      else { setSoal(d.soal || []); setFase("intro"); }
    })();
  }, [router]);

  // timer per soal
  useEffect(() => {
    if (fase !== "main") return;
    t0.current = performance.now();
    setSisaMs(total);
    setPilih(-1);
    const iv = setInterval(() => {
      const left = total - (performance.now() - t0.current);
      if (left <= 0) { clearInterval(iv); lewat(-1, total); } else setSisaMs(left);
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, idx]);

  function lewat(p: number, msPaksa?: number) {
    if (lock.current === idx) return; // satu jawaban per soal (hindari lompat ganda)
    lock.current = idx;
    const s = soal[idx];
    if (s) jwbRef.current.push({ soal_id: s.id, pilih: p, ms: msPaksa ?? performance.now() - t0.current });
    if (idx + 1 < soal.length) setIdx(idx + 1);
    else selesai();
  }

  function jawab(pos: number, asli: number) {
    if (pilih !== -1) return;
    setPilih(pos);
    setTimeout(() => lewat(asli), 220);
  }

  async function selesai() {
    setFase("hitung");
    try {
      const r = await fetch("/api/kuis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "kirim", kuis_id: kuis?.id, jawaban: jwbRef.current }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Gagal mengirim.");
      setHasil({ poin: d.poin, benar: d.benar, rank: d.rank });
      setPapan(d.papan || []);
      setFase("hasil");
    } catch {
      setHasil({ poin: 0, benar: 0, rank: null });
      setFase("hasil");
    }
  }

  function mulai() { jwbRef.current = []; setIdx(0); setFase("main"); }

  const det = Math.max(0, Math.ceil(sisaMs / 1000));
  const C = 301.6, off = C * (1 - Math.max(0, Math.min(1, sisaMs / total)));

  return (
    <div className="kz">
      <Band>
        <div className="hero"><h1 className="kz-glitch">KUIS LOMBA</h1><p>Adu cepat, kumpul poin — rebut gelar juara.</p></div>
      </Band>
      <main className="page kz-main" style={{ maxWidth: 480 }}>

        {fase === "muat" && <p className="memuat"><span className="spin" /> Memuat…</p>}

        {fase === "kosong" && <div className="kz-term"><div className="kz-bar"><i /><i /><i /><span>root@sbtp:~/kuis</span></div><div className="kz-body" style={{ textAlign: "center" }}><p className="kz-dim">// belum ada kuis aktif saat ini.</p><p className="kz-dim" style={{ marginTop: 8 }}>Pantau terus — kuis berikutnya segera hadir!</p></div></div>}

        {fase === "belum" && kuis && <div className="kz-term"><div className="kz-body" style={{ textAlign: "center" }}><b style={{ color: "var(--yel)" }}>{kuis.judul}</b><p className="kz-dim" style={{ marginTop: 8 }}>Soal belum disiapkan pengurus. Coba lagi nanti.</p></div></div>}

        {fase === "intro" && kuis && (
          <>
            <div className="kz-term">
              <div className="kz-bar"><i /><i /><i /><span>root@sbtp:~/kuis-lomba</span></div>
              <div className="kz-body">
                <div className="kz-prompt">&gt; ./mulai</div>
                <div className="kz-judul">{kuis.judul}</div>
                <div className="kz-meta">{soal.length} SOAL · {kuis.waktu_soal}s/SOAL · MAIN SEKALI</div>
                <div className="kz-prizes">
                  {kuis.hadiah1 && <div>&gt; <b className="g1">[JUARA 1]</b> {kuis.hadiah1}</div>}
                  {kuis.hadiah2 && <div>&gt; <b className="g2">[JUARA 2]</b> {kuis.hadiah2}</div>}
                  {kuis.hadiah3 && <div>&gt; <b className="g3">[JUARA 3]</b> {kuis.hadiah3}</div>}
                </div>
              </div>
            </div>
            <button className="kz-btn" onClick={mulai}>&gt; MULAI_KUIS</button>
            <p className="kz-sub">Setelah dimulai tidak bisa diulang. Makin cepat &amp; benar = makin besar poin.</p>
            <Papan papan={papan} uid={uid} />
          </>
        )}

        {fase === "main" && soal[idx] && (
          <div className="kz-play">
            <div className="kz-prog"><span className="kz-dim">SOAL {idx + 1}/{soal.length}</span><span style={{ color: "var(--yel)" }}>★ {jwbRef.current.length} dijawab</span></div>
            <div className="kz-ring">
              <svg width="112" height="112" viewBox="0 0 112 112">
                <circle cx="56" cy="56" r="48" fill="none" stroke="#3a1418" strokeWidth="10" />
                <circle cx="56" cy="56" r="48" fill="none" stroke="url(#kg)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={off} transform="rotate(-90 56 56)" style={{ transition: "stroke-dashoffset .1s linear" }} />
                <defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f5c400" /><stop offset="1" stopColor="#e01230" /></linearGradient></defs>
              </svg>
              <div className="kz-num">{det}</div>
            </div>
            <div className="kz-soal">{soal[idx].pertanyaan}</div>
            {soal[idx].opsi.map((o, pos) => (
              <button key={pos} className={"kz-opt" + (pilih === pos ? " pick" : "")} onClick={() => jawab(pos, o.i)} disabled={pilih !== -1}>
                <span className="k">{KEY[pos]}</span> {o.t}
              </button>
            ))}
          </div>
        )}

        {fase === "hitung" && <p className="memuat"><span className="spin" /> Menghitung skor…</p>}

        {fase === "hasil" && (
          <>
            <div className="kz-score">
              <div className="kz-dim" style={{ fontSize: 12 }}>&gt; poin_kamu</div>
              <div className="kz-s">{hasil?.poin ?? 0}</div>
              <div className="kz-w">{hasil?.benar ?? 0} benar{hasil?.rank ? ` · Peringkat #${hasil.rank}` : ""}</div>
            </div>
            <Papan papan={papan} uid={uid} />
            {kuis && (kuis.hadiah1 || kuis.hadiah2 || kuis.hadiah3) && (
              <p className="kz-sub">🏆 {[kuis.hadiah1 && `1: ${kuis.hadiah1}`, kuis.hadiah2 && `2: ${kuis.hadiah2}`, kuis.hadiah3 && `3: ${kuis.hadiah3}`].filter(Boolean).join(" · ")}</p>
            )}
            <p className="kz-sub">Kamu sudah mengikuti kuis ini. Nantikan kuis berikutnya!</p>
            <p className="kz-sub"><Link href="/"><b style={{ color: "var(--yel)" }}>← Kembali ke beranda</b></Link></p>
          </>
        )}
      </main>
      <NavPublik />
    </div>
  );
}

function Papan({ papan, uid }: { papan: Skor[]; uid: string }) {
  if (!papan.length) return null;
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div className="kz-lead">
      <div className="kz-lh">// papan_peringkat.log</div>
      {papan.map((x, i) => (
        <div key={x.user_id} className={"kz-lr" + (x.user_id === uid ? " me" : "")}>
          <span className="rk">{medal[i] || String(i + 1).padStart(2, "0")}</span>
          <span className="nm">{x.user_id === uid ? "KAMU" : x.nama}</span>
          <span className="pt">{x.poin}</span>
        </div>
      ))}
    </div>
  );
}
