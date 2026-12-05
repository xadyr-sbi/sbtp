"use client";

import { useEffect, useRef, useState } from "react";
import { Ikon, Sheet, toast } from "./ui";
import { batasGeser, dekode, gambarKta, potongKta, putar, siapkanSumber } from "@/lib/gambar";

type Bmp = Awaited<ReturnType<typeof dekode>>;

/** Pilih foto, atur potongan pas foto 3x4 (geser & perbesar), lalu simpan 300x400 JPEG (± 30 KB). */
export function PotongKta({ open, onClose, onSimpan }: { open: boolean; onClose: () => void; onSimpan: (data: string) => Promise<void> }) {
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [sibuk, setSibuk] = useState(false);
  const asal = useRef<Bmp | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const tarik = useRef<{ px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    if (!open) { setSrc(null); asal.current = null; setRot(0); setZoom(1); setOff({ x: 0, y: 0 }); }
  }, [open]);
  useEffect(() => { if (asal.current) setSrc(putar(asal.current, rot)); }, [rot]);
  useEffect(() => { if (src && cv.current) gambarKta(cv.current, src, zoom, off.x, off.y); }, [src, zoom, off]);

  const jepit = (x: number, y: number, z = zoom) => {
    if (!src) return { x: 0, y: 0 };
    const { mx, my } = batasGeser(src, z);
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  async function pilih(f?: File) {
    if (!f) return;
    try {
      const s = await siapkanSumber(f, 1400);
      asal.current = await dekode(s.blob);
      setRot(0); setZoom(1); setOff({ x: 0, y: 0 });
      setSrc(putar(asal.current, 0));
    } catch { toast("Foto tidak bisa dibaca. Coba foto lain (JPG/PNG)."); }
  }
  function ubahZoom(z: number) { setZoom(z); setOff((o) => jepit(o.x, o.y, z)); }
  async function simpan() {
    if (!src) return;
    setSibuk(true);
    try { await onSimpan(potongKta(src, zoom, off.x, off.y)); } finally { setSibuk(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Foto KTA">
      {!src ? (
        <div className="form">
          <p className="hint">Pakai foto setengah badan, wajah menghadap depan, latar polos, pakaian rapi. Foto otomatis dipotong ukuran pas foto 3×4 dan dikecilkan.</p>
          <div className="btns">
            <label className="btn p"><Ikon n="user" s={18} />Ambil foto<input type="file" accept="image/*" capture="user" hidden onChange={(e) => { void pilih(e.target.files?.[0]); e.target.value = ""; }} /></label>
            <label className="btn"><Ikon n="up" s={18} />Pilih dari galeri<input type="file" accept="image/*" hidden onChange={(e) => { void pilih(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
        </div>
      ) : (
        <div className="form">
          <div className="kta-bingkai">
            <canvas
              ref={cv} width={480} height={640} aria-label="Geser untuk mengatur posisi foto"
              onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId); tarik.current = { px: e.clientX, py: e.clientY, x: off.x, y: off.y, w: r.width, h: r.height }; }}
              onPointerMove={(e) => { const t = tarik.current; if (!t) return; setOff(jepit(t.x + (e.clientX - t.px) / t.w, t.y + (e.clientY - t.py) / t.h)); }}
              onPointerUp={() => (tarik.current = null)} onPointerCancel={() => (tarik.current = null)}
              onWheel={(e) => ubahZoom(Math.max(1, Math.min(4, zoom - e.deltaY / 600)))}
            />
            <span className="kta-garis" aria-hidden="true" />
          </div>
          <p className="hint" style={{ textAlign: "center" }}>Geser foto agar wajah di tengah bingkai.</p>
          <div className="fld">
            <label className="f" htmlFor="zoom">Perbesar</label>
            <input id="zoom" type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => ubahZoom(+e.target.value)} />
          </div>
          <div className="btns">
            <button type="button" className="btn s" onClick={() => { setRot((r) => (r + 270) % 360); setOff({ x: 0, y: 0 }); }} aria-label="Putar ke kiri">⟲ Putar</button>
            <button type="button" className="btn s" onClick={() => { setRot((r) => (r + 90) % 360); setOff({ x: 0, y: 0 }); }} aria-label="Putar ke kanan">⟳ Putar</button>
            <label className="btn s">Ganti foto<input type="file" accept="image/*" hidden onChange={(e) => { void pilih(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
          <div className="btns">
            <button type="button" className="btn p" disabled={sibuk} onClick={() => void simpan()}>{sibuk ? <><span className="spin" />Menyimpan…</> : "Simpan foto KTA"}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
