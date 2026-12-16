"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";
import { mulaiMusik, stopMusik, petir } from "@/lib/gameAudio";

// ====== tipe & logika murni ======
type Cell = number; // 0 kosong, 1..5 warna
type Piece = { id: number; cells: [number, number][]; warna: number; fsbi?: boolean; huruf?: Record<string, string> };
type Skor = { user_id: string; nama: string; skor: number };

const N = 8;
const idx = (r: number, c: number) => r * N + c;
const kosongPapan = (): Cell[] => new Array(N * N).fill(0);

// kumpulan bentuk balok (sudah dinormalkan). yang kecil diperbanyak biar sering muncul.
const BENTUK: [number, number][][] = [
  [[0, 0]], [[0, 0]], [[0, 0]],
  [[0, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 1], [1, 1], [2, 1], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [0, 2], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
];

let seq = 1;
function buatBalok(): Piece {
  const cells = BENTUK[Math.floor(Math.random() * BENTUK.length)];
  const warna = 1 + Math.floor(Math.random() * 5);
  return { id: seq++, cells: cells.map((x) => [x[0], x[1]]) as [number, number][], warna };
}
function balokFSBI(): Piece {
  return {
    id: seq++, fsbi: true, warna: 6,
    cells: [[0, 0], [0, 1], [1, 0], [1, 1]],
    huruf: { "0,0": "F", "0,1": "S", "1,0": "B", "1,1": "I" },
  };
}
function set3(): Piece[] {
  const p = [buatBalok(), buatBalok(), buatBalok()];
  if (Math.random() < 0.13) p[Math.floor(Math.random() * 3)] = balokFSBI(); // bonus langka
  return p;
}
function bisaTaruh(g: Cell[], p: Piece, R: number, C: number): boolean {
  for (const [dr, dc] of p.cells) {
    const r = R + dr, c = C + dc;
    if (r < 0 || r >= N || c < 0 || c >= N) return false;
    if (g[idx(r, c)] !== 0) return false;
  }
  return true;
}
function adaRuang(g: Cell[], p: Piece): boolean {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (bisaTaruh(g, p, r, c)) return true;
  return false;
}
const dims = (p: Piece) => {
  let mr = 0, mc = 0;
  for (const [r, c] of p.cells) { mr = Math.max(mr, r); mc = Math.max(mc, c); }
  return { rows: mr + 1, cols: mc + 1 };
};

// ====== komponen ======
export default function GamePage() {
  const router = useRouter();
  const [grid, setGrid] = useState<Cell[]>(kosongPapan);
  const [tray, setTray] = useState<(Piece | null)[]>([null, null, null]);
  const [skor, setSkor] = useState(0);
  const [over, setOver] = useState(false);
  const [tutup, setTutup] = useState(false);
  const [mulai, setMulai] = useState(false);
  const [retak, setRetak] = useState<Set<number>>(new Set());
  const busyRef = useRef(false);

  const [rekor, setRekor] = useState(0);
  const [rank, setRank] = useState<number | null>(null);
  const [pemain, setPemain] = useState(0);
  const [papan, setPapan] = useState<Skor[]>([]);
  const [uid, setUid] = useState("");
  const [rekorBaru, setRekorBaru] = useState(false);

  const boardRef = useRef<HTMLDivElement>(null);
  const cellRef = useRef(40);
  const [drag, setDrag] = useState<{ p: Piece; i: number; x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ R: number; C: number; ok: boolean } | null>(null);
  const dragRef = useRef<typeof drag>(null);
  dragRef.current = drag;
  const hoverRef = useRef<typeof hover>(null);
  hoverRef.current = hover;
  const gridRef = useRef(grid);
  gridRef.current = grid;

  // muat papan peringkat + rekor
  const muatPapan = useCallback(async () => {
    try {
      const r = await fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "papan" }) });
      if (!r.ok) return;
      const d = await r.json();
      setRekor(d.rekor || 0); setRank(d.rank ?? null); setPemain(d.pemain || 0);
      setPapan(d.papan || []); setUid(d.uid || "");
    } catch { /* abaikan */ }
  }, []);
  useEffect(() => {
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) { router.replace("/masuk?ke=/game/blok"); return; } // wajib login
      muatPapan();
    })();
  }, [muatPapan, router]);

  // hentikan musik saat keluar halaman
  useEffect(() => () => stopMusik(), []);

  function mulaiMain() {
    setGrid(kosongPapan());
    setTray(set3());
    setRetak(new Set()); busyRef.current = false;
    setSkor(0); setOver(false); setTutup(false); setRekorBaru(false); setMulai(true);
    mulaiMusik();
  }

  async function selesai(skorAkhir: number) {
    setOver(true);
    stopMusik();
    if (!uid) return; // belum login → tidak disimpan
    try {
      const r = await fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tahap: "skor", skor: skorAkhir }) });
      if (!r.ok) return;
      const d = await r.json();
      setRekorBaru(!!d.rekorBaru); setRekor(d.rekor || 0); setRank(d.rank ?? null);
      setPemain(d.pemain || 0); setPapan(d.papan || []);
    } catch { /* abaikan */ }
  }

  // tempatkan balok ke papan di (R,C)
  function taruh(p: Piece, i: number, R: number, C: number) {
    const sisa = tray.slice();
    sisa[i] = null;
    const trayBaru = sisa.some(Boolean) ? sisa : set3();

    if (p.fsbi) {
      // taruh blok FSBI
      const g0 = grid.slice();
      for (const [dr, dc] of p.cells) g0[idx(R + dr, C + dc)] = p.warna;
      // sel yang akan hancur: 2 baris + 2 kolom yang ditempati
      const baris = new Set<number>(), kolom = new Set<number>();
      for (const [dr, dc] of p.cells) { baris.add(R + dr); kolom.add(C + dc); }
      const blast = new Set<number>();
      baris.forEach((r) => { for (let c = 0; c < N; c++) blast.add(idx(r, c)); });
      kolom.forEach((c) => { for (let r = 0; r < N; r++) blast.add(idx(r, c)); });

      // tampilkan FSBI + retakan, bunyikan petir, lalu pecah setelah jeda
      setGrid(g0); setTray(trayBaru); setRetak(blast); busyRef.current = true;
      try { petir(); } catch { /* audio tak siap */ }

      window.setTimeout(() => {
        const g1 = g0.slice();
        blast.forEach((k) => { g1[k] = 0; });
        const skorBaru = skor + p.cells.length + 300;
        setGrid(g1); setRetak(new Set()); setSkor(skorBaru);
        if (skorBaru > rekor) { setRekor(skorBaru); setRekorBaru(true); }
        busyRef.current = false;
        const hidup = trayBaru.filter(Boolean) as Piece[];
        if (!hidup.some((pp) => adaRuang(g1, pp))) selesai(skorBaru);
      }, 430);
      return;
    }

    // balok biasa: cek baris & kolom penuh
    const g = grid.slice();
    for (const [dr, dc] of p.cells) g[idx(R + dr, C + dc)] = p.warna;
    let tambah = p.cells.length;
    const barisPenuh: number[] = [], kolomPenuh: number[] = [];
    for (let r = 0; r < N; r++) { let full = true; for (let c = 0; c < N; c++) if (g[idx(r, c)] === 0) { full = false; break; } if (full) barisPenuh.push(r); }
    for (let c = 0; c < N; c++) { let full = true; for (let r = 0; r < N; r++) if (g[idx(r, c)] === 0) { full = false; break; } if (full) kolomPenuh.push(c); }
    const L = barisPenuh.length + kolomPenuh.length;
    barisPenuh.forEach((r) => { for (let c = 0; c < N; c++) g[idx(r, c)] = 0; });
    kolomPenuh.forEach((c) => { for (let r = 0; r < N; r++) g[idx(r, c)] = 0; });
    if (L > 0) tambah += L * 100 + (L > 1 ? (L - 1) * 50 : 0);

    const skorBaru = skor + tambah;
    setGrid(g); setTray(trayBaru); setSkor(skorBaru);
    if (skorBaru > rekor) { setRekor(skorBaru); setRekorBaru(true); }

    const hidup = trayBaru.filter(Boolean) as Piece[];
    if (!hidup.some((pp) => adaRuang(g, pp))) selesai(skorBaru);
  }
  const taruhRef = useRef(taruh);
  taruhRef.current = taruh;

  // === seret-taruh (pointer) ===
  const onMove = useCallback((e: PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY;
    setDrag({ ...d, x, y });
    const b = boardRef.current?.getBoundingClientRect();
    if (!b) return;
    const cell = cellRef.current;
    const { rows, cols } = dims(d.p);
    const lift = cell * 0.6;
    // posisi kiri-atas balok mengambang
    const left = x - (cols * cell) / 2;
    const top = y - rows * cell - lift;
    const C = Math.round((left - b.left) / cell);
    const R = Math.round((top - b.top) / cell);
    if (R < 0 || C < 0 || R + rows > N || C + cols > N) { setHover(null); return; }
    setHover({ R, C, ok: bisaTaruh(gridRef.current, d.p, R, C) });
  }, []);

  const onUp = useCallback(() => {
    const d = dragRef.current, h = hoverRef.current;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    if (d && h && h.ok) taruhRef.current(d.p, d.i, h.R, h.C);
    setDrag(null); setHover(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onMove]);

  function mulaiSeret(e: React.PointerEvent, p: Piece, i: number) {
    if (over || busyRef.current) return;
    const b = boardRef.current?.getBoundingClientRect();
    if (b) cellRef.current = b.width / N;
    setDrag({ p, i, x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // sel yang jadi pratinjau penempatan
  const prev = new Set<number>();
  if (drag && hover) for (const [dr, dc] of drag.p.cells) prev.add(idx(hover.R + dr, hover.C + dc));

  const med = (i: number) => (["🥇", "🥈", "🥉"][i] || `${i + 1}`);

  return (
    <>
      <Band>
        <div className="hero"><h1>Game Blok</h1><p>Asah otak · kejar rekor</p></div>
      </Band>

      <main className="page gm" style={{ maxWidth: 480 }}>
        <div className="gstat">
          <div className="gbox"><span className="k">Skor</span><b>{skor.toLocaleString("id-ID")}</b></div>
          <div className="gbox rek"><span className="k">Rekor</span><b>{rekor.toLocaleString("id-ID")}</b></div>
        </div>

        <div className={"gboard-wrap" + (over && !tutup ? " off" : "")}>
          <div className={"gboard" + (retak.size ? " shake" : "")} ref={boardRef}>
            {grid.map((v, i) => {
              const on = v !== 0;
              const pv = prev.has(i);
              const cls = "gc" + (on ? ` c${v}` : "") + (pv ? (hover?.ok ? " pv ok" : " pv no") : "") + (retak.has(i) ? " retak" : "");
              return <div key={i} className={cls} />;
            })}
          </div>
          {!mulai && (
            <div className="goverlay">
              <button className="btn p" onClick={mulaiMain}>Mulai Main</button>
            </div>
          )}
          {over && !tutup && (
            <div className="goverlay">
              <div className="gend">
                <button className="gclose" onClick={() => setTutup(true)} aria-label="Berhenti main, lihat skor">✕</button>
                <div className="t">Permainan selesai</div>
                <div className="s">Skor: <b>{skor.toLocaleString("id-ID")}</b></div>
                {rekorBaru && <div className="rb">🎉 Rekor baru!</div>}
                {rank && <div className="rk">Peringkat #{rank} dari {pemain} pemain</div>}
                <button className="btn p" onClick={mulaiMain}>Main lagi</button>
              </div>
            </div>
          )}
        </div>

        {over && tutup && (
          <div className="gtray" style={{ justifyContent: "center" }}>
            <button className="btn p" onClick={mulaiMain}>Main lagi</button>
          </div>
        )}

        {mulai && !over && (
          <div className="gtray">
            {tray.map((p, i) => {
              if (!p) return <div className="gslot" key={i} />;
              const { rows, cols } = dims(p);
              const used = drag?.i === i;
              return (
                <div className={"gslot" + (used ? " drag" : "")} key={i}
                  onPointerDown={(e) => mulaiSeret(e, p, i)} style={{ touchAction: "none" }}>
                  <div className="gp" style={{ gridTemplateColumns: `repeat(${cols},1fr)`, gridTemplateRows: `repeat(${rows},1fr)` }}>
                    {Array.from({ length: rows * cols }).map((_, k) => {
                      const r = Math.floor(k / cols), c = k % cols;
                      const has = p.cells.some(([a, b]) => a === r && b === c);
                      if (!has) return <i key={k} className="gpc off" />;
                      if (p.fsbi) return <i key={k} className="gpc fsbi">{p.huruf?.[`${r},${c}`]}</i>;
                      return <i key={k} className={`gpc c${p.warna}`} />;
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="ghint">Seret balok ke papan. Penuhi satu baris atau kolom untuk pecah &amp; dapat poin.
          Balok <b className="fsbiTxt">FSBI</b> (bonus langka) menghancurkan 2 baris + 2 kolom sekaligus.</p>

        {/* papan peringkat */}
        <section className="card gpapan">
          <div className="row-h"><h2>Papan Peringkat</h2><span className="hint">{pemain} pemain</span></div>
          {papan.length === 0 ? (
            <p className="hint">Belum ada skor. Jadilah yang pertama! 🏆</p>
          ) : (
            <div className="plist">
              {papan.map((s, i) => (
                <div className={"prow" + (s.user_id === uid ? " me" : "")} key={s.user_id}>
                  <span className="pn">{med(i)}</span>
                  <span className="pnm">{s.nama}{s.user_id === uid ? " (kamu)" : ""}</span>
                  <span className="psc">{s.skor.toLocaleString("id-ID")}</span>
                </div>
              ))}
            </div>
          )}
          {uid && rank && rank > papan.length && (
            <div className="prow me out"><span className="pn">{rank}</span><span className="pnm">Kamu</span><span className="psc">{rekor.toLocaleString("id-ID")}</span></div>
          )}
        </section>
      </main>

      {/* balok mengambang saat diseret */}
      {drag && (() => {
        const { rows, cols } = dims(drag.p);
        const cell = cellRef.current;
        const lift = cell * 0.6;
        return (
          <div className="gfloat" style={{
            left: drag.x - (cols * cell) / 2, top: drag.y - rows * cell - lift,
            gridTemplateColumns: `repeat(${cols},${cell}px)`, gridTemplateRows: `repeat(${rows},${cell}px)`,
          }}>
            {Array.from({ length: rows * cols }).map((_, k) => {
              const r = Math.floor(k / cols), c = k % cols;
              const has = drag.p.cells.some(([a, b]) => a === r && b === c);
              if (!has) return <i key={k} className="gfc off" />;
              if (drag.p.fsbi) return <i key={k} className="gfc fsbi">{drag.p.huruf?.[`${r},${c}`]}</i>;
              return <i key={k} className={`gfc c${drag.p.warna}`} />;
            })}
          </div>
        );
      })()}

      <NavPublik />
    </>
  );
}
