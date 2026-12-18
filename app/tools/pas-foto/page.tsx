"use client";

import { useEffect, useRef, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

const WARNA = [
  { id: "merah", nama: "Merah", hex: "#D11A2A" },
  { id: "merah-t", nama: "Merah terang", hex: "#F5333B" },
  { id: "merah-g", nama: "Merah tua", hex: "#9E1420" },
  { id: "biru", nama: "Biru", hex: "#1E5FBF" },
  { id: "biru-t", nama: "Biru terang", hex: "#3B82F6" },
  { id: "biru-g", nama: "Biru tua", hex: "#0A3A8B" },
  { id: "putih", nama: "Putih", hex: "#FFFFFF" },
];

type BBox = { minX: number; minY: number; maxX: number; maxY: number };

export default function PasFoto() {
  const [status, setStatus] = useState<"idle" | "proses" | "siap" | "error">("idle");
  const [pesan, setPesan] = useState("");
  const [warna, setWarna] = useState(WARNA[0]);
  const [zoom, setZoom] = useState(1);
  const [geser, setGeser] = useState(0);
  const [adaFoto, setAdaFoto] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const cutRef = useRef<HTMLCanvasElement | null>(null);
  const bboxRef = useRef<BBox | null>(null);
  const segRef = useRef<unknown>(null);
  const prev34 = useRef<HTMLCanvasElement | null>(null);
  const prev46 = useRef<HTMLCanvasElement | null>(null);

  function pilih(f: File) {
    setStatus("idle"); setPesan("");
    const img = new Image();
    img.onload = () => { imgRef.current = img; setAdaFoto(true); cutRef.current = null; bboxRef.current = null; gambarAsli(); };
    img.onerror = () => setPesan("Gagal membaca foto.");
    img.src = URL.createObjectURL(f);
  }

  // tampilkan foto asli (sebelum diproses) di preview
  function gambarAsli() {
    const img = imgRef.current; if (!img) return;
    for (const [c, W, H] of [[prev34.current, 270, 360], [prev46.current, 240, 360]] as [HTMLCanvasElement | null, number, number][]) {
      if (!c) continue; c.width = W; c.height = H;
      const ctx = c.getContext("2d"); if (!ctx) continue;
      ctx.fillStyle = "#e9e4e0"; ctx.fillRect(0, 0, W, H);
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.globalAlpha = 0.5; ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); ctx.globalAlpha = 1;
    }
  }

  async function segmenter() {
    if (segRef.current) return segRef.current;
    const mp = await import("@mediapipe/tasks-vision");
    const vision = await mp.FilesetResolver.forVisionTasks(WASM);
    segRef.current = await mp.ImageSegmenter.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: "IMAGE",
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
    return segRef.current;
  }

  async function proses() {
    const img = imgRef.current; if (!img) return;
    setStatus("proses"); setPesan("Menyiapkan & memproses… (pertama kali agak lama)");
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const seg: any = await segmenter();
      await new Promise((r) => setTimeout(r, 30));
      const s0 = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
      const W0 = Math.round(img.naturalWidth * s0), H0 = Math.round(img.naturalHeight * s0);
      const base = document.createElement("canvas"); base.width = W0; base.height = H0;
      base.getContext("2d")!.drawImage(img, 0, 0, W0, H0);

      const res = seg.segment(base);
      const mask = res.confidenceMasks[0];
      const mw = mask.width, mh = mask.height;
      const arr = mask.getAsFloat32Array();
      // Betulkan bila mask terbalik: tengah-bawah biasanya ORANG, sudut biasanya LATAR.
      {
        let cs = 0, cn = 0, ks = 0, kn = 0;
        for (let y = (mh * 0.45) | 0; y < (mh * 0.85 | 0); y++) for (let x = (mw * 0.4) | 0; x < (mw * 0.6 | 0); x++) { cs += arr[y * mw + x]; cn++; }
        const bw = (mw * 0.12) | 0, bh = (mh * 0.12) | 0;
        for (const [ox, oy] of [[0, 0], [mw - bw, 0], [0, mh - bh], [mw - bw, mh - bh]]) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { ks += arr[(oy + y) * mw + (ox + x)]; kn++; }
        if (cs / Math.max(1, cn) < ks / Math.max(1, kn)) for (let i = 0; i < arr.length; i++) arr[i] = 1 - arr[i];
      }
      // mask -> grayscale kecil
      const mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
      const mctx = mc.getContext("2d")!; const mid = mctx.createImageData(mw, mh);
      for (let i = 0; i < mw * mh; i++) { const v = Math.max(0, Math.min(255, Math.round(arr[i] * 255))); mid.data[i * 4] = v; mid.data[i * 4 + 1] = v; mid.data[i * 4 + 2] = v; mid.data[i * 4 + 3] = 255; }
      mctx.putImageData(mid, 0, 0);
      mask.close?.(); res.close?.();

      // upscale mask -> W0×H0 untuk alpha halus
      const um = document.createElement("canvas"); um.width = W0; um.height = H0;
      const umctx = um.getContext("2d")!; umctx.imageSmoothingEnabled = true; umctx.drawImage(mc, 0, 0, W0, H0);
      const umid = umctx.getImageData(0, 0, W0, H0).data;

      const cut = document.createElement("canvas"); cut.width = W0; cut.height = H0;
      const cctx = cut.getContext("2d")!; cctx.drawImage(base, 0, 0);
      const cid = cctx.getImageData(0, 0, W0, H0);
      let minX = W0, minY = H0, maxX = 0, maxY = 0, ada = false;
      for (let p = 0; p < W0 * H0; p++) {
        const a = umid[p * 4];
        cid.data[p * 4 + 3] = a;
        if (a > 128) { ada = true; const x = p % W0, y = (p / W0) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
      cctx.putImageData(cid, 0, 0);
      cutRef.current = cut;
      bboxRef.current = ada ? { minX, minY, maxX, maxY } : { minX: 0, minY: 0, maxX: W0, maxY: H0 };
      setStatus("siap"); setPesan("");
      render();
    } catch (e) {
      setStatus("error");
      setPesan("Gagal memproses. Pastikan koneksi internet aktif (untuk mengunduh mesin AI sekali di awal), lalu coba lagi. " + ((e as Error).message || ""));
    }
  }

  function komposit(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = warna.hex; ctx.fillRect(0, 0, W, H);
    const cut = cutRef.current, bb = bboxRef.current; if (!cut || !bb) return;
    const bw = Math.max(1, bb.maxX - bb.minX);
    const sc = (W * 0.84) / bw * zoom;
    const cx = (bb.minX + bb.maxX) / 2;
    const destX = W / 2 - cx * sc;
    const destY = H * 0.07 + geser * H - bb.minY * sc;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cut, destX, destY, cut.width * sc, cut.height * sc);
  }

  function render() {
    for (const [c, W, H] of [[prev34.current, 270, 360], [prev46.current, 240, 360]] as [HTMLCanvasElement | null, number, number][]) {
      if (!c) continue; c.width = W; c.height = H;
      const ctx = c.getContext("2d"); if (ctx) komposit(ctx, W, H);
    }
  }

  useEffect(() => { if (status === "siap") render(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [warna, zoom, geser, status]);

  function unduh(cmW: number, cmH: number, nama: string) {
    if (!cutRef.current) return;
    const px = (cm: number) => Math.round(cm * 300 / 2.54);
    const W = px(cmW), H = px(cmH);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    komposit(c.getContext("2d")!, W, H);
    c.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a"); a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    }, "image/jpeg", 0.95);
  }

  return (
    <>
      <Band><div className="hero"><h1>Pas Foto</h1><p>Ganti background &amp; ukuran 3×4 / 4×6</p></div></Band>
      <main className="page" style={{ maxWidth: 560 }}>
        <section className="card">
          <label className="drop">
            <span className="btn s">{adaFoto ? "Ganti foto" : "Ambil / pilih foto"}</span>
            <span style={{ flex: 1, minWidth: 0 }} className="small mut">JPG/PNG — foto wajah menghadap depan, latar polos lebih baik.</span>
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pilih(f); e.target.value = ""; }} />
          </label>

          <div className="pf-prev">
            <div><canvas ref={prev34} className="pf-cv" style={{ width: 135, height: 180 }} /><div className="pf-cap">3×4</div></div>
            <div><canvas ref={prev46} className="pf-cv" style={{ width: 120, height: 180 }} /><div className="pf-cap">4×6</div></div>
          </div>

          {adaFoto && status !== "siap" && (
            <button className="btn full p" style={{ marginTop: 12 }} disabled={status === "proses"} onClick={proses}>
              {status === "proses" ? "Memproses…" : "✨ Hapus background & proses"}
            </button>
          )}
          {pesan && <p className="small" style={{ color: status === "error" ? "var(--red2)" : "var(--mut)", marginTop: 10 }}>{pesan}</p>}

          {status === "siap" && (
            <>
              <div className="pf-lbl">Warna background</div>
              <div className="pf-sw">
                {WARNA.map((w) => (
                  <button key={w.id} className={"pf-c" + (warna.id === w.id ? " on" : "")} onClick={() => setWarna(w)} title={w.nama}>
                    <span className="pf-d" style={{ background: w.hex, border: w.id === "putih" ? "1px solid #0003" : "none" }} />
                    {w.nama.replace("Merah ", "M.").replace("Biru ", "B.")}
                  </button>
                ))}
              </div>

              <div className="pf-lbl">Perbesar</div>
              <input type="range" min={0.7} max={1.7} step={0.02} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="pf-rng" />
              <div className="pf-lbl">Geser atas / bawah</div>
              <input type="range" min={-0.2} max={0.2} step={0.01} value={geser} onChange={(e) => setGeser(+e.target.value)} className="pf-rng" />

              <div className="out" style={{ marginTop: 14 }}>
                <div className="o"><b>3×4 cm</b><small>300 dpi</small><button className="dl" onClick={() => unduh(3, 4, "pas-foto-3x4.jpg")}>⬇ Unduh</button></div>
                <div className="o"><b>4×6 cm</b><small>300 dpi</small><button className="dl" onClick={() => unduh(4, 6, "pas-foto-4x6.jpg")}>⬇ Unduh</button></div>
              </div>
            </>
          )}

          <p className="small mut" style={{ marginTop: 12, lineHeight: 1.5 }}>
            Background dihapus & diproses langsung di HP Bapak — foto tidak dikirim ke server mana pun. Pemakaian pertama mengunduh mesin AI sekali (butuh internet), setelah itu lebih cepat.
          </p>
        </section>
      </main>
      <NavPublik />
    </>
  );
}
