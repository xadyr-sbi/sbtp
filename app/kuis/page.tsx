"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { pad } from "@/lib/fmt";
import { unlockAudio, detak, bpmAt } from "@/lib/detak";

type Kuis = { id: string; judul: string; waktu_soal: number; mulai: string | null; aktif_sampai: string | null; hadiah1: string | null; hadiah2: string | null; hadiah3: string | null };
type Soal = { id: string; urutan: number; pertanyaan: string; opsi: { t: string; i: number }[] };
type Skor = { user_id: string; nama: string; poin: number; benar: number };
type Jwb = { soal_id: string; pilih: number; ms: number };
type Fase = "muat" | "kosong" | "belum" | "belumMulai" | "intro" | "main" | "hitung" | "hasil" | "berakhir";
const KEY = ["A", "B", "C", "D"];
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const fmtDT = (s?: string | null) => { if (!s) return "—"; const d = new Date(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtDTS = (s?: string | null) => { if (!s) return "—"; const d = new Date(s); return `${d.getDate()} ${BLN[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export default function KuisPage() {
  const router = useRouter();
  const [fase, setFase] = useState<Fase>("muat");
  const [kuis, setKuis] = useState<Kuis | null>(null);
  const [jumlah, setJumlah] = useState(0);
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

  // musik detak jantung (makin cepat saat waktu menipis, reset tiap soal)
  const [bisu, setBisu] = useState(false);
  const beatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playing = useRef(false);
  const totalRef = useRef(total); totalRef.current = total;
  useEffect(() => { try { setBisu(localStorage.getItem("kuisBisu") === "1"); } catch { /* */ } }, []);
  function heartLoop() {
    if (!playing.current) return;
    const p = (performance.now() - t0.current) / totalRef.current;
    detak(p);
    beatTimer.current = setTimeout(heartLoop, (60 / bpmAt(p)) * 1000);
  }
  function startHeart() { if (playing.current) return; unlockAudio(); playing.current = true; heartLoop(); }
  function stopHeart() { playing.current = false; if (beatTimer.current) { clearTimeout(beatTimer.current); beatTimer.current = null; } }
  useEffect(() => {
    if (fase === "main" && !bisu) startHeart(); else stopHeart();
    return () => stopHeart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, bisu]);
  function toggleBisu() { setBisu((b) => { const nv = !b; try { localStorage.setItem("kuisBisu", nv ? "1" : "0"); } catch { /* */ } return nv; }); }

  const muat = useCallback(async () => {
    const r = await fetch("/api/kuis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "main" }) });
    if (r.status === 401) { router.replace("/masuk?ke=/kuis"); return; }
    const d = await r.json();
    setUid(d.uid || "");
    setPapan(d.papan || []);
    if (d.kosong) { setFase("kosong"); return; }
    setKuis(d.kuis);
    setJumlah(d.jumlah ?? (d.soal?.length || 0));
    if (d.belumMulai) { setFase("belumMulai"); return; }
    if (d.habis) { setFase("berakhir"); return; }
    if (d.sudah) {
      const rank = (d.papan || []).findIndex((x: Skor) => x.user_id === d.uid) + 1;
      setHasil({ poin: d.skor?.poin ?? 0, benar: d.skor?.benar ?? 0, rank: rank || null });
      setFase("hasil");
    } else if (d.belumAdaSoal) { setFase("belum"); }
    else { setSoal(d.soal || []); setFase("intro"); }
  }, [router]);

  useEffect(() => { muat(); }, [muat]);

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

  function mulai() { unlockAudio(); jwbRef.current = []; setIdx(0); setFase("main"); }

  const det = Math.max(0, Math.ceil(sisaMs / 1000));
  const C = 301.6, off = C * (1 - Math.max(0, Math.min(1, sisaMs / total)));
  const adaHadiah = !!(kuis && (kuis.hadiah1 || kuis.hadiah2 || kuis.hadiah3));

  return (
    <div className="kz">
      <Band>
        <div className="hero"><h1 className="kz-glitch">KUIS LOMBA</h1><p>Adu cepat, kumpul poin — rebut gelar juara.</p></div>
      </Band>
      <main className="page kz-main" style={{ maxWidth: 480 }}>

        {fase === "muat" && <p className="memuat"><span className="spin" /> Memuat…</p>}

        {fase === "kosong" && <div className="kz-term"><div className="kz-bar"><i /><i /><i /><span>root@sbtp:~/kuis</span></div><div className="kz-body" style={{ textAlign: "center" }}><p className="kz-dim">// belum ada kuis aktif saat ini.</p><p className="kz-dim" style={{ marginTop: 8 }}>Pantau terus — kuis berikutnya segera hadir!</p></div></div>}

        {fase === "belum" && kuis && <><Kepala kuis={kuis} badge={<span className="kz-badge soon">⏳ BELUM DIBUKA</span>} /><p className="kz-sub" style={{ marginTop: 14 }}>Soal belum disiapkan pengurus. Coba lagi nanti.</p></>}

        {/* BELUM MULAI — hitung mundur ke jam mulai */}
        {fase === "belumMulai" && kuis && (
          <>
            <Kepala kuis={kuis} badge={<span className="kz-badge soon">⏳ BELUM DIBUKA</span>} />
            {kuis.mulai && <HitungMundur ke={kuis.mulai} warna="y" label="MULAI DALAM" onHabis={muat} />}
            <Jadwal kuis={kuis} jumlah={jumlah} />
            <Hadiah kuis={kuis} />
            <div className="kz-off">🔒 BELUM DIBUKA</div>
            <Papan papan={papan} uid={uid} />
          </>
        )}

        {/* SEDANG BERLANGSUNG */}
        {fase === "intro" && kuis && (
          <>
            <Kepala kuis={kuis} badge={<span className="kz-badge live"><span className="kz-dot" />LIVE · SEDANG BERLANGSUNG</span>} />
            {kuis.aktif_sampai && <HitungMundur ke={kuis.aktif_sampai} warna="r" label="BERAKHIR DALAM" onHabis={muat} />}
            <div className="kz-meta" style={{ textAlign: "center", margin: kuis.aktif_sampai ? "0 0 4px" : "14px 0 4px" }}>{soal.length} SOAL · {kuis.waktu_soal}s/SOAL · MAIN SEKALI</div>
            <button className="kz-btn" onClick={mulai}>⚡ MULAI KUIS →</button>
            <p className="kz-sub">Setelah dimulai tidak bisa diulang. Makin cepat &amp; benar = makin besar poin.</p>
            <Jadwal kuis={kuis} ringkas />
            <Hadiah kuis={kuis} />
            <Papan papan={papan} uid={uid} />
          </>
        )}

        {fase === "main" && soal[idx] && (
          <div className="kz-play">
            <div className="kz-prog">
              <span className="kz-dim">SOAL {idx + 1}/{soal.length}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "var(--kzyel)" }}>★ {jwbRef.current.length}</span>
                <button type="button" className="kz-mute" onClick={toggleBisu} aria-label={bisu ? "Nyalakan suara" : "Bisukan suara"}>{bisu ? "🔇" : "🔊"}</button>
              </span>
            </div>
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
            {adaHadiah && kuis && <p className="kz-sub">🏆 {[kuis.hadiah1 && `1: ${kuis.hadiah1}`, kuis.hadiah2 && `2: ${kuis.hadiah2}`, kuis.hadiah3 && `3: ${kuis.hadiah3}`].filter(Boolean).join(" · ")}</p>}
            <p className="kz-sub">Kamu sudah mengikuti kuis ini. Nantikan kuis berikutnya!</p>
            <p className="kz-sub"><Link href="/"><b style={{ color: "var(--kzyel)" }}>← Kembali ke beranda</b></Link></p>
          </>
        )}

        {/* BERAKHIR — podium juara */}
        {fase === "berakhir" && kuis && (
          <>
            <Kepala kuis={kuis} badge={<span className="kz-badge end">🏁 TELAH BERAKHIR</span>} />
            {papan.length > 0 ? (
              <>
                <div className="kz-hd" style={{ textAlign: "center", border: 0, padding: 0, marginTop: 18 }}>🏆 JUARA</div>
                <Podium papan={papan} />
                <Hadiah kuis={kuis} />
                {papan.length > 3 && <Papan papan={papan.slice(3)} uid={uid} base={3} judul="// peringkat_lengkap.log" />}
              </>
            ) : (
              <p className="kz-sub" style={{ marginTop: 14 }}>Kuis telah berakhir. Tidak ada peserta.</p>
            )}
            <p className="kz-sub"><Link href="/"><b style={{ color: "var(--kzyel)" }}>← Kembali ke beranda</b></Link></p>
          </>
        )}
      </main>
      <NavPublik />
    </div>
  );
}

function Kepala({ kuis, badge }: { kuis: Kuis; badge: React.ReactNode }) {
  return (
    <div className="kz-head">
      <div className="kz-hrow">
        <div className="kz-logo lg"><img src="/logo.png" alt="FSBI" /></div>
        <div><div className="kz-tag">SBTP-FSBI · KUIS LOMBA</div><div className="kz-jd">{kuis.judul}</div></div>
      </div>
      {badge}
    </div>
  );
}

function HitungMundur({ ke, warna, label, onHabis }: { ke: string; warna: "y" | "r"; label: string; onHabis?: () => void }) {
  const [sisa, setSisa] = useState(() => Math.max(0, new Date(ke).getTime() - Date.now()));
  const cb = useRef(onHabis); cb.current = onHabis;
  useEffect(() => {
    const iv = setInterval(() => {
      const s = Math.max(0, new Date(ke).getTime() - Date.now());
      setSisa(s);
      if (s <= 0) { clearInterval(iv); cb.current?.(); }
    }, 1000);
    return () => clearInterval(iv);
  }, [ke]);
  const d = Math.floor(sisa / 86400000), h = Math.floor(sisa / 3600000) % 24, m = Math.floor(sisa / 60000) % 60, s = Math.floor(sisa / 1000) % 60;
  return (
    <div className="kz-cd">
      <div className="kz-cdl">{label}</div>
      <div className="kz-cdt">
        {d > 0 && <><span className={warna}>{pad(d)}</span><span className="u">h</span></>}
        <span className={warna}>{pad(h)}</span><span className="u">j</span>
        <span className={warna}>{pad(m)}</span><span className="u">m</span>
        <span className={warna}>{pad(s)}</span><span className="u">d</span>
      </div>
    </div>
  );
}

function Jadwal({ kuis, jumlah, ringkas }: { kuis: Kuis; jumlah?: number; ringkas?: boolean }) {
  return (
    <>
      <div className="kz-hd">JADWAL</div>
      <div className="kz-jad">
        <div className="kz-jr"><span className="kz-jk">🟢 Mulai</span><span className="kz-jv">{ringkas ? fmtDTS(kuis.mulai) : fmtDT(kuis.mulai)}</span></div>
        <div className="kz-jr"><span className="kz-jk">🔴 Berakhir</span><span className="kz-jv r">{ringkas ? fmtDTS(kuis.aktif_sampai) : fmtDT(kuis.aktif_sampai)}</span></div>
        {!ringkas && <div className="kz-jr"><span className="kz-jk">⏱️ Waktu / soal</span><span className="kz-jv">{kuis.waktu_soal} detik</span></div>}
        {!ringkas && jumlah != null && jumlah > 0 && <div className="kz-jr"><span className="kz-jk">❓ Jumlah soal</span><span className="kz-jv">{jumlah} soal</span></div>}
      </div>
    </>
  );
}

function Hadiah({ kuis }: { kuis: Kuis }) {
  if (!kuis.hadiah1 && !kuis.hadiah2 && !kuis.hadiah3) return null;
  return (
    <>
      <div className="kz-hd">HADIAH</div>
      <div className="kz-pr">
        <div className="kz-pc g1"><div className="m">🥇</div><div className="n">JUARA 1</div>{kuis.hadiah1 && <div className="h">{kuis.hadiah1}</div>}</div>
        <div className="kz-pc"><div className="m">🥈</div><div className="n">JUARA 2</div>{kuis.hadiah2 && <div className="h">{kuis.hadiah2}</div>}</div>
        <div className="kz-pc"><div className="m">🥉</div><div className="n">JUARA 3</div>{kuis.hadiah3 && <div className="h">{kuis.hadiah3}</div>}</div>
      </div>
    </>
  );
}

function Podium({ papan }: { papan: Skor[] }) {
  const urut = [papan[1], papan[0], papan[2]];
  const bar = ["b2", "b1", "b3"], rk = ["2", "1", "3"];
  return (
    <div className="kz-pod">
      {urut.map((x, i) => (
        <div className="kz-col" key={i} style={x ? undefined : { opacity: .35 }}>
          <div className="nm">{x ? x.nama : "—"}</div>
          {x && <div className="ps">{x.poin}</div>}
          <div className={"kz-pbar " + bar[i]}>{rk[i]}</div>
        </div>
      ))}
    </div>
  );
}

function Papan({ papan, uid, base = 0, judul }: { papan: Skor[]; uid: string; base?: number; judul?: string }) {
  if (!papan.length) return null;
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div className="kz-lead">
      <div className="kz-lh">{judul || "// papan_peringkat.log"}</div>
      {papan.map((x, i) => {
        const r = base + i;
        return (
          <div key={x.user_id} className={"kz-lr" + (x.user_id === uid ? " me" : "")}>
            <span className="rk">{r < 3 ? medal[r] : String(r + 1).padStart(2, "0")}</span>
            <span className="nm">{x.user_id === uid ? "KAMU" : x.nama}</span>
            <span className="pt">{x.poin}</span>
          </div>
        );
      })}
    </div>
  );
}
