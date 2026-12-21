"use client";

import { useEffect, useRef, useState, type PointerEvent as PtrEvent } from "react";
import { Band, NavPublik } from "@/components/Publik";
import {
  WARNA, UKURAN, TF0, lukis, zoomAbout, dariMask, siapkanHalus, buatPersona,
  type BBox, type Dasar, type Halus, type KodeUkuran, type TF,
} from "./olah";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
import { portrait } from "./modnet";
const PV_H = 440; // tinggi pratinjau di layar (px)

const jepit = (v: number) => Math.max(-1, Math.min(1, v));

export default function PasFoto() {
  const [status, setStatus] = useState<"idle" | "proses" | "siap" | "error">("idle");
  const [pesan, setPesan] = useState("");
  const [warna, setWarna] = useState(WARNA[0]);
  const [ukuran, setUkuran] = useState<KodeUkuran>("3x4");
  const [terang, setTerang] = useState(0);
  const [kontras, setKontras] = useState(0);
  const [bersih, setBersih] = useState(12);
  const [halus, setHalus] = useState(0);
  const [adaFoto, setAdaFoto] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  const dasarRef = useRef<Dasar | null>(null);
  const hlRef = useRef<Halus | null>(null);
  const personaRef = useRef<HTMLCanvasElement | null>(null);
  const bboxRef = useRef<BBox | null>(null);
  const [detail, setDetail] = useState(true);
  const [engine, setEngine] = useState("");
  const tfRef = useRef<TF>({ ...TF0 });
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const jarak = useRef(0);
  const lastTap = useRef(0);
  const statusRef = useRef(status);
  const renderRef = useRef<() => void>(() => {});
  statusRef.current = status;

  const u = UKURAN[ukuran];

  /* ---------- pilih foto ---------- */
  function pilih(f: File) {
    setPesan("");
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      imgRef.current = img;
      dasarRef.current = null; hlRef.current = null; personaRef.current = null; bboxRef.current = null;
      tfRef.current = { ...TF0 };
      setBersih(12); setTerang(0); setKontras(0); setHalus(0); setStatus("idle"); setAdaFoto(true);
    };
    img.onerror = () => setPesan("Gagal membaca foto.");
    img.src = URL.createObjectURL(f);
  }

  /* ---------- menggambar pratinjau ---------- */
  function gambarAsli(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.fillStyle = "#e9e4e0"; ctx.fillRect(0, 0, W, H);
    const img = imgRef.current; if (!img) return;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.globalAlpha = 0.5;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    ctx.globalAlpha = 1;
  }

  function render() {
    const c = cvRef.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wi = Math.round(((PV_H * u.cmW) / u.cmH) * dpr), Hi = Math.round(PV_H * dpr);
    if (c.width !== Wi) c.width = Wi;
    if (c.height !== Hi) c.height = Hi;
    const ctx = c.getContext("2d"); if (!ctx) return;
    if (status === "siap") lukis(ctx, Wi, Hi, warna.hex, personaRef.current, bboxRef.current, tfRef.current);
    else gambarAsli(ctx, Wi, Hi);
  }
  renderRef.current = render;

  /* ---------- terang, kontras & haluskan (hanya orangnya) ---------- */
  function bangunPersona() {
    const d = dasarRef.current; if (!d) return;
    if (halus > 0 && !hlRef.current) hlRef.current = siapkanHalus(d);
    const data = buatPersona(d, hlRef.current, kontras, halus, terang, bersih);
    let P = personaRef.current;
    if (!P || P.width !== d.w || P.height !== d.h) {
      P = document.createElement("canvas"); P.width = d.w; P.height = d.h; personaRef.current = P;
    }
    P.getContext("2d")!.putImageData(data, 0, 0);
  }

  // 1) bangun ulang gambar orang bila terang/kontras/haluskan berubah
  useEffect(() => {
    if (status === "siap") bangunPersona();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, terang, kontras, halus, bersih]);

  // 2) gambar ulang pratinjau
  useEffect(() => {
    render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, warna, ukuran, terang, kontras, halus, bersih, adaFoto]);

  // roda mouse = perbesar/perkecil (harus listener asli agar bisa preventDefault)
  useEffect(() => {
    const c = cvRef.current; if (!c) return;
    const onWheel = (e: WheelEvent) => {
      if (statusRef.current !== "siap") return;
      e.preventDefault();
      const r = c.getBoundingClientRect();
      zoomAbout(tfRef.current, e.deltaY < 0 ? 1.08 : 1 / 1.08, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      renderRef.current();
    };
    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
  }, [adaFoto]);

  /* ---------- geser & cubit langsung di foto ---------- */
  function pDown(e: PtrEvent<HTMLCanvasElement>) {
    if (status !== "siap") return;
    const m = ptrs.current;
    jarak.current = m.size === 0 ? 0 : 9999;
    m.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function pMove(e: PtrEvent<HTMLCanvasElement>) {
    const m = ptrs.current;
    const p = m.get(e.pointerId); if (!p) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tf = tfRef.current;
    if (m.size === 1) {
      const mx = e.clientX - p.x, my = e.clientY - p.y;
      jarak.current += Math.abs(mx) + Math.abs(my);
      tf.x = jepit(tf.x + mx / r.width);
      tf.y = jepit(tf.y + my / r.height);
    } else if (m.size === 2) {
      const ids = Array.from(m.keys());
      const lain = m.get(ids[0] === e.pointerId ? ids[1] : ids[0]);
      if (lain) {
        const d0 = Math.hypot(p.x - lain.x, p.y - lain.y);
        const d1 = Math.hypot(e.clientX - lain.x, e.clientY - lain.y);
        if (d0 > 0 && d1 > 0) {
          zoomAbout(tf, d1 / d0, ((e.clientX + lain.x) / 2 - r.left) / r.width, ((e.clientY + lain.y) / 2 - r.top) / r.height);
        }
      }
    }
    m.set(e.pointerId, { x: e.clientX, y: e.clientY });
    render();
  }

  function pUp(e: PtrEvent<HTMLCanvasElement>) {
    const m = ptrs.current;
    if (!m.has(e.pointerId)) return;
    const sendiri = m.size === 1;
    m.delete(e.pointerId);
    if (sendiri && jarak.current < 8) {
      const now = Date.now();
      if (now - lastTap.current < 320) { // ketuk dua kali = posisi awal
        tfRef.current = { ...TF0 };
        lastTap.current = 0;
        render();
      } else lastTap.current = now;
    }
  }

  function pBatal(e: PtrEvent<HTMLCanvasElement>) {
    ptrs.current.delete(e.pointerId);
  }

  /* ---------- hapus background ---------- */
  async function extract(base: HTMLCanvasElement) {
    const mp = await import("@mediapipe/tasks-vision");
    const vision = await mp.FilesetResolver.forVisionTasks(WASM);
    const seg = await mp.ImageSegmenter.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
    });
    try {
      const res = seg.segment(base);
      try {
        const masks = res.confidenceMasks;
        if (!masks || masks.length < 1) throw new Error("Mask tidak lengkap");
        const mask = masks[0];
        return dariMask(base, mask.getAsFloat32Array(), mask.width, mask.height);
      } finally { res.close(); }
    } finally { seg.close(); }
  }

  async function proses() {
    const img = imgRef.current; if (!img) return;
    setStatus("proses"); setPesan("Menyiapkan & memproses… (pertama kali agak lama)");
    try {
      await new Promise((r) => setTimeout(r, 30));
      const s0 = Math.min(1, (detail ? 1600 : 1100) / Math.max(img.naturalWidth, img.naturalHeight));
      const W0 = Math.round(img.naturalWidth * s0), H0 = Math.round(img.naturalHeight * s0);
      const base = document.createElement("canvas"); base.width = W0; base.height = H0;
      base.getContext("2d", { willReadFrequently: true })!.drawImage(img, 0, 0, W0, H0);

      let hasil;
      try {
        hasil = detail ? await portrait(base) : await extract(base);
        setEngine(detail ? "Detail · MODNet" : "Ringan");
      } catch (err) {
        if (!detail) throw err;
        setPesan("Mode Detail belum tersedia. Mencoba mode Ringan…");
        hasil = await extract(base);
        setEngine("Ringan · pengganti mode Detail");
      }

      dasarRef.current = hasil.dasar;
      bboxRef.current = hasil.bbox;
      hlRef.current = null;
      personaRef.current = null;
      tfRef.current = { ...TF0 };
      setPesan("");
      setStatus("siap");
    } catch (e) {
      setStatus("error");
      setPesan("Gagal memproses. Pastikan internet aktif (untuk mengunduh mesin AI sekali di awal), lalu coba lagi. " + ((e as Error).message || ""));
    }
  }

  /* ---------- unduh ---------- */
  function unduh() {
    const P = personaRef.current; if (!P) return;
    const px = (cm: number) => Math.round((cm * 300) / 2.54);
    const W = px(u.cmW), H = px(u.cmH);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    lukis(c.getContext("2d")!, W, H, warna.hex, P, bboxRef.current, tfRef.current);
    c.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url; a.download = `pas-foto-${ukuran}.jpg`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    }, "image/jpeg", 0.95);
  }

  function aturUlang() { setTerang(0); setKontras(0); setHalus(0); }

  return (
    <>
      <Band><div className="hero"><h1>Pas Foto</h1><p>Ganti background &amp; ukuran 3×4 / 4×6</p></div></Band>
      <main className="page nx-photo" style={{ maxWidth: 560 }}>
        <section className="card">
          <div className="nx-title"><h2>Studio pas foto</h2><small>AI di perangkat</small></div>
          {status === "siap" ? <div className="nx-title"><strong>{engine}</strong><button className="btn s" onClick={() => setStatus("idle")}>Ganti mode</button></div> :
            <div className="nx-modes">{[true,false].map(high => <button key={String(high)} disabled={status === "proses"} aria-pressed={detail === high} onClick={() => setDetail(high)}>
              <b>{high ? "Detail · MODNet" : "Ringan"}</b>
              {high ? "Tepi rambut & pakaian" : "Hemat memori"}
            </button>)}</div>}
          <label className="drop">
            <span className="btn s">{adaFoto ? "Ganti foto" : "Ambil / pilih foto"}</span>
            <span style={{ flex: 1, minWidth: 0 }} className="small mut">JPG/PNG — foto wajah menghadap depan, latar polos lebih baik.</span>
            <input disabled={status === "proses"} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pilih(f); e.target.value = ""; }} />
          </label>

          {status === "siap" && (
            <>
              <div className="pf-lbl">Ukuran</div>
              <div className="pf-sw">
                {(Object.keys(UKURAN) as KodeUkuran[]).map((k) => (
                  <button key={k} className={"pf-c" + (ukuran === k ? " on" : "")} onClick={() => setUkuran(k)}>
                    {UKURAN[k].label} cm
                  </button>
                ))}
              </div>
            </>
          )}

          {adaFoto && (
            <div className="pf-prev">
              <div>
                <canvas
                  ref={cvRef}
                  className="pf-cv"
                  style={{
                    width: Math.round((PV_H * u.cmW) / u.cmH), maxWidth: "100%", height: "auto",
                    aspectRatio: `${u.cmW} / ${u.cmH}`, touchAction: "none",
                    cursor: status === "siap" ? "grab" : "default", userSelect: "none",
                  }}
                  onPointerDown={pDown}
                  onPointerMove={pMove}
                  onPointerUp={pUp}
                  onPointerCancel={pBatal}
                />
                {status === "siap" && (
                  <div className="pf-cap" style={{ fontWeight: 400 }}>
                    Seret = geser · cubit / roda mouse = perbesar · ketuk 2× = posisi awal
                  </div>
                )}
              </div>
            </div>
          )}

          {adaFoto && status !== "siap" && (
            <button className="btn full p" style={{ marginTop: 12 }} disabled={status === "proses"} onClick={proses}>
              {status === "proses" ? "Memproses…" : "✨ Hapus background & proses"}
            </button>
          )}
          {pesan && <p className="small" style={{ color: status === "error" ? "var(--red2)" : "var(--mut)", marginTop: 10 }}>{pesan}</p>}

          {status === "siap" && (
            <>
              <label className="pf-lbl" htmlFor="clean">Bersihkan latar ({bersih}%)</label>
              <input id="clean" type="range" min="0" max="50" value={bersih} onChange={e=>setBersih(Number(e.target.value))} style={{width:"100%"}} />
              <small className="mut">Geser ke kanan jika latar masih terlihat. Kurangi jika rambut atau jari ikut terhapus.</small>
              <div className="pf-lbl">Warna background</div>
              <div className="pf-sw">
                {WARNA.map((w) => (
                  <button key={w.id} className={"pf-c" + (warna.id === w.id ? " on" : "")} onClick={() => setWarna(w)} title={w.nama}>
                    <span className="pf-d" style={{ background: w.hex, border: w.id === "putih" ? "1px solid #0003" : "none" }} />
                    {w.nama.replace("Merah ", "M.").replace("Biru ", "B.")}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 16 }}>
                <div className="pf-lbl" style={{ margin: "0 0 2px" }}>
                  Terang / gelap ({terang > 0 ? "+" : ""}{terang})
                </div>
                <input
                  type="range" min={-50} max={50} step={1} value={terang}
                  onChange={(e) => setTerang(+e.target.value)}
                  className="pf-rng" style={{ display: "block", margin: "0 0 10px" }}
                />
                <div className="pf-lbl" style={{ margin: "0 0 2px" }}>
                  Kontras ({kontras > 0 ? "+" : ""}{kontras})
                </div>
                <input
                  type="range" min={-50} max={50} step={1} value={kontras}
                  onChange={(e) => setKontras(+e.target.value)}
                  className="pf-rng" style={{ display: "block", margin: "0 0 10px" }}
                />
                <div className="pf-lbl" style={{ margin: "0 0 2px" }}>
                  Haluskan wajah ({halus})
                </div>
                <input
                  type="range" min={0} max={100} step={1} value={halus}
                  onChange={(e) => setHalus(+e.target.value)}
                  className="pf-rng" style={{ display: "block", margin: 0 }}
                />
              </div>

              <button className="btn s" style={{ marginTop: 10 }} onClick={aturUlang} disabled={terang === 0 && kontras === 0 && halus === 0}>
                Atur ulang terang, kontras &amp; halus
              </button>

              <button className="btn full p" style={{ marginTop: 14 }} onClick={unduh}>
                ⬇ Unduh {u.label} cm (setara 300 dpi)
              </button>
            </>
          )}

          <p className="small mut" style={{ marginTop: 12, lineHeight: 1.5 }}>
            Foto diproses di perangkat Anda. Mode Detail memuat MODNet dari situs ini (sekitar 37 MB). Mode Ringan memakai MediaPipe. Periksa tepi rambut dan bahu sebelum mengunduh.
          </p>
        </section>
      </main>
      <NavPublik />
    </>
  );
}