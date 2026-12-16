"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";

const N = 20;        // kotak per sisi (makin banyak = petak makin kecil, ruang gerak lebih luas)
const PX = 360;      // ukuran logis kanvas
const CELL = PX / N;

type P = { x: number; y: number };
type Papan = { nama: string; skor: number };

export default function SnakePage() {
  const router = useRouter();
  const [skor, setSkor] = useState(0);
  const [over, setOver] = useState(false);
  const [main, setMain] = useState(false);
  const [rekor, setRekor] = useState<number | null>(null);
  const [papan, setPapan] = useState<Papan[]>([]);
  const [siap, setSiap] = useState(false);

  const cvRef = useRef<HTMLCanvasElement>(null);
  const ular = useRef<P[]>([]);
  const dir = useRef<P>({ x: 1, y: 0 });
  const dirNext = useRef<P>({ x: 1, y: 0 });
  const makan = useRef<P>({ x: 10, y: 7 });
  const jenisMakan = useRef<"normal" | "fsbi">("normal");
  const makanFsbi = useRef<P[]>([]);
  const timer = useRef<number | null>(null);
  const speed = useRef(160);
  const skorRef = useRef(0);
  const mainRef = useRef(false);
  const tickRef = useRef<() => void>(() => {});

  const muatPapan = useCallback(async () => {
    const { data } = await sb().from("snake_skor").select("nama,skor").order("skor", { ascending: false }).limit(20);
    setPapan((data as Papan[]) || []);
  }, []);

  const gambar = useCallback(() => {
    const cv = cvRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const r = getComputedStyle(document.documentElement);
    const v = (n: string, d: string) => (r.getPropertyValue(n).trim() || d);
    ctx.fillStyle = v("--sand", "#1a1512"); ctx.fillRect(0, 0, PX, PX);
    ctx.strokeStyle = v("--line", "#2f2820"); ctx.lineWidth = 1;
    for (let i = 1; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, PX); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(PX, i * CELL); ctx.stroke();
    }
    // makanan
    if (jenisMakan.current === "fsbi") {
      const huruf = ["F", "S", "B", "I"]; const p = 2;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      makanFsbi.current.forEach((c, i) => {
        ctx.fillStyle = v("--red", "#c8102e");
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(c.x * CELL + p, c.y * CELL + p, CELL - 2 * p, CELL - 2 * p, 4); ctx.fill(); }
        else ctx.fillRect(c.x * CELL + p, c.y * CELL + p, CELL - 2 * p, CELL - 2 * p);
        ctx.fillStyle = v("--yel", "#f5c400");
        ctx.font = "800 " + Math.round(CELL * 0.62) + "px Archivo, system-ui, sans-serif";
        ctx.fillText(huruf[i], c.x * CELL + CELL / 2, c.y * CELL + CELL / 2 + 1);
      });
    } else {
      const m = makan.current;
      ctx.fillStyle = v("--yel", "#f5c400");
      ctx.beginPath(); ctx.arc(m.x * CELL + CELL / 2, m.y * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    // ular
    const body = v("--red", "#c8102e"); const head = v("--red2", "#ff5d74");
    ular.current.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? head : body;
      const p = 2;
      const rr = 5;
      const x = s.x * CELL + p, y = s.y * CELL + p, w = CELL - p * 2, h = CELL - p * 2;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, rr); ctx.fill(); }
      else ctx.fillRect(x, y, w, h);
    });
  }, []);

  const taruhMakan = useCallback((snake: P[]) => {
    const kosong = (c: P) => !snake.some((s) => s.x === c.x && s.y === c.y);
    // Sesekali FSBI: 4 petak berjajar (F S B I), muncul saat ular sudah panjang
    if (snake.length >= 6 && Math.random() < 0.2) {
      for (let coba = 0; coba < 40; coba++) {
        const y = Math.floor(Math.random() * N);
        const x = Math.floor(Math.random() * (N - 3));
        const run = [0, 1, 2, 3].map((i) => ({ x: x + i, y }));
        if (run.every(kosong)) { makanFsbi.current = run; jenisMakan.current = "fsbi"; return; }
      }
    }
    // Makanan normal
    let p: P;
    do { p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; }
    while (!kosong(p));
    makan.current = p; makanFsbi.current = []; jenisMakan.current = "normal";
  }, []);

  const simpan = useCallback(async (nilai: number) => {
    if (nilai <= 0) return;
    const { error } = await sb().rpc("snake_simpan", { p_skor: nilai });
    if (!error) {
      setRekor((lama) => (lama == null || nilai > lama ? nilai : lama));
      muatPapan();
    }
  }, [muatPapan]);

  const henti = useCallback(() => {
    if (timer.current) { clearInterval(timer.current); timer.current = null; }
  }, []);

  const gameOver = useCallback(() => {
    henti(); mainRef.current = false; setMain(false); setOver(true);
    simpan(skorRef.current);
  }, [henti, simpan]);

  const jalankan = useCallback(() => {
    henti();
    timer.current = window.setInterval(() => tickRef.current(), speed.current);
  }, [henti]);

  // tick selalu versi terbaru (baca ref), disimpan di tickRef
  tickRef.current = () => {
    dir.current = dirNext.current;
    const h = ular.current[0];
    // tembus dinding: keluar satu sisi, muncul di sisi seberang
    const nx = (h.x + dir.current.x + N) % N, ny = (h.y + dir.current.y + N) % N;
    const kena = jenisMakan.current === "fsbi"
      ? makanFsbi.current.some((c) => c.x === nx && c.y === ny)
      : nx === makan.current.x && ny === makan.current.y;
    const badan = kena ? ular.current : ular.current.slice(0, -1);
    if (badan.some((s) => s.x === nx && s.y === ny)) return gameOver();
    let baru = [{ x: nx, y: ny }, ...ular.current];
    if (kena) {
      if (jenisMakan.current === "fsbi") {
        skorRef.current += 20; setSkor(skorRef.current);              // bonus + ular memendek 4 petak
        baru = baru.slice(0, Math.max(3, ular.current.length - 4));
      } else {
        skorRef.current += 10; setSkor(skorRef.current);              // normal: tumbuh + makin cepat
        if (speed.current > 80) { speed.current -= 4; jalankan(); }
      }
      taruhMakan(baru);
    } else { baru.pop(); }
    ular.current = baru;
    gambar();
  };

  const mulai = useCallback(() => {
    ular.current = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    dir.current = { x: 1, y: 0 }; dirNext.current = { x: 1, y: 0 };
    speed.current = 160; skorRef.current = 0; setSkor(0);
    taruhMakan(ular.current);
    setOver(false); setMain(true); mainRef.current = true;
    gambar(); jalankan();
  }, [taruhMakan, gambar, jalankan]);

  const arah = useCallback((dx: number, dy: number) => {
    if (!mainRef.current) return;
    if (dx === -dir.current.x && dy === -dir.current.y) return; // tak boleh berbalik
    dirNext.current = { x: dx, y: dy };
  }, []);

  // init kanvas + muat data
  useEffect(() => {
    const cv = cvRef.current;
    if (cv) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = PX * dpr; cv.height = PX * dpr;
      const ctx = cv.getContext("2d"); if (ctx) ctx.scale(dpr, dpr);
    }
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) { router.replace("/masuk?ke=/game/snake"); return; }
      const { data: r } = await sb().from("snake_skor").select("skor").eq("user_id", user.id).maybeSingle();
      if (r) setRekor((r as { skor: number }).skor);
      await muatPapan();
      setSiap(true);
      gambar();
    })();
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [router, muatPapan, gambar]);

  // keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      };
      const m = map[e.key];
      if (m) { e.preventDefault(); arah(m[0], m[1]); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [arah]);

  // swipe
  const sentuh = useRef<P | null>(null);
  function tStart(e: React.TouchEvent) { const t = e.touches[0]; sentuh.current = { x: t.clientX, y: t.clientY }; }
  function tEnd(e: React.TouchEvent) {
    const s = sentuh.current; if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
    if (Math.abs(dx) > Math.abs(dy)) arah(dx > 0 ? 1 : -1, 0); else arah(0, dy > 0 ? 1 : -1);
    sentuh.current = null;
  }

  return (
    <>
      <Band>
        <div className="hero"><h1>Snake</h1><p>Game ular klasik · kejar rekor</p></div>
      </Band>
      <main className="page" style={{ maxWidth: 440 }}>
        {!siap ? (
          <p className="kempty">Memuat…</p>
        ) : (
          <>
            <div className="snakestat">
              <div className="gbox"><span className="k">Skor</span><b>{skor}</b></div>
              <div className="gbox"><span className="k">Rekormu</span><b>{rekor ?? 0}</b></div>
            </div>
            <div className="snakewrap">
              <canvas ref={cvRef} width={PX} height={PX} className="snakecv" style={{ width: "min(92vw, 360px)", height: "min(92vw, 360px)", touchAction: "none" }}
                onTouchStart={tStart} onTouchEnd={tEnd} />
              {!main && (
                <button className="snakeplay" onClick={mulai}>
                  {over ? `Skor ${skor} · Main lagi` : "▶ Mulai"}
                </button>
              )}
            </div>

            <div className="dpad">
              <button className="dbtn up" onClick={() => arah(0, -1)} aria-label="Atas">▲</button>
              <button className="dbtn left" onClick={() => arah(-1, 0)} aria-label="Kiri">◀</button>
              <button className="dbtn right" onClick={() => arah(1, 0)} aria-label="Kanan">▶</button>
              <button className="dbtn down" onClick={() => arah(0, 1)} aria-label="Bawah">▼</button>
            </div>
            <p className="kempty" style={{ textAlign: "center" }}>Geser layar, pakai tombol panah, atau keyboard (↑↓←→ / WASD).</p>
            <p className="kempty" style={{ textAlign: "center", marginTop: 0 }}>Petak <b style={{ color: "var(--red2)" }}>FSBI</b> (4 kotak) → dimakan: ular memendek 4 petak + bonus.</p>

            <Link href="/game" className="btn full" style={{ marginTop: 6 }}>‹ Permainan lain</Link>

            <div className="papan">
              <h2>🏆 Papan Peringkat</h2>
              {papan.length === 0 ? (
                <p className="kempty">Belum ada skor. Jadilah yang pertama!</p>
              ) : (
                papan.map((p, i) => (
                  <div className="prow" key={i}>
                    <span className="prank">{i + 1}</span>
                    <span className="pnama">{p.nama}</span>
                    <span className="pkpm"><b>{p.skor}</b></span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </main>
      <NavPublik />
    </>
  );
}
