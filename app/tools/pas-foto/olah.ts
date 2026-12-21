// app/tools/pas-foto/olah.ts
// Fungsi bantu Pas Foto: pengolahan gambar (tanpa React).

export type BBox = { minX: number; minY: number; maxX: number; maxY: number };
export type TF = { z: number; x: number; y: number };
export type Dasar = { rgba: Uint8ClampedArray; alpha: Uint8ClampedArray; w: number; h: number };
export type Halus = { r: Uint8ClampedArray; g: Uint8ClampedArray; b: Uint8ClampedArray; kulit: Uint8ClampedArray };
export type KodeUkuran = "3x4" | "4x6";

export const WARNA = [
  { id: "merah", nama: "Merah", hex: "#D11A2A" },
  { id: "merah-t", nama: "Merah terang", hex: "#F5333B" },
  { id: "merah-g", nama: "Merah tua", hex: "#9E1420" },
  { id: "biru", nama: "Biru", hex: "#1E5FBF" },
  { id: "biru-t", nama: "Biru terang", hex: "#3B82F6" },
  { id: "biru-g", nama: "Biru tua", hex: "#0A3A8B" },
  { id: "putih", nama: "Putih", hex: "#FFFFFF" },
];

export const UKURAN: Record<KodeUkuran, { cmW: number; cmH: number; label: string }> = {
  "3x4": { cmW: 3, cmH: 4, label: "3×4" },
  "4x6": { cmW: 4, cmH: 6, label: "4×6" },
};

export const TF0: TF = { z: 1, x: 0, y: 0 };
const ATAS = 0.07; // jarak puncak kepala dari tepi atas (pecahan tinggi)
const LEBAR = 0.84; // lebar orang terhadap lebar bingkai

/* ---------- alat dasar ---------- */
function boxBlur(src: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  const tmp = new Uint8ClampedArray(w * h);
  const out = new Uint8ClampedArray(w * h);
  const d = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / d;
      sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / d;
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

const ramp = (v: number, lo: number, hi: number, s: number) =>
  Math.max(0, Math.min(1, Math.min((v - (lo - s)) / s, (hi + s - v) / s)));

/* ---------- zoom dengan titik fokus (fx, fy = pecahan 0..1 dari bingkai) ---------- */
export function zoomAbout(tf: TF, f: number, fx: number, fy: number) {
  const z2 = Math.min(4, Math.max(0.4, tf.z * f));
  const g = z2 / tf.z;
  const ox = 0.5 + tf.x, oy = ATAS + tf.y;
  tf.z = z2;
  tf.x = Math.max(-1, Math.min(1, fx - (fx - ox) * g - 0.5));
  tf.y = Math.max(-1, Math.min(1, fy - (fy - oy) * g - ATAS));
}

/* ---------- menggambar hasil (dipakai pratinjau & unduhan) ---------- */
export function lukis(
  ctx: CanvasRenderingContext2D, W: number, H: number, hex: string,
  P: HTMLCanvasElement | null, bb: BBox | null, tf: TF,
) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, W, H);
  if (!P || !bb) return;
  const bw = Math.max(1, bb.maxX - bb.minX);
  const sc = ((W * LEBAR) / bw) * tf.z;
  const cx = (bb.minX + bb.maxX) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(P, W * (0.5 + tf.x) - cx * sc, H * (ATAS + tf.y) - bb.minY * sc, P.width * sc, P.height * sc);
}

/* ---------- hasil segmentasi -> piksel orang + kotak pembatas ---------- */
export function dariMask(base: HTMLCanvasElement, arrAsli: Float32Array, mw: number, mh: number, knownForeground = false) {
  const w = base.width, h = base.height;
  const arr = new Float32Array(arrAsli);

  // Betulkan bila mask terbalik: tengah-bawah biasanya ORANG, sudut biasanya LATAR.
  let cs = 0, cn = 0, ks = 0, kn = 0;
  for (let y = Math.floor(mh * 0.45); y < Math.floor(mh * 0.85); y++)
    for (let x = Math.floor(mw * 0.4); x < Math.floor(mw * 0.6); x++) { cs += arr[y * mw + x]; cn++; }
  const bw = Math.floor(mw * 0.12), bh = Math.floor(mh * 0.12);
  for (const [ox, oy] of [[0, 0], [mw - bw, 0], [0, mh - bh], [mw - bw, mh - bh]])
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { ks += arr[(oy + y) * mw + ox + x]; kn++; }
  if (!knownForeground && cs / Math.max(1, cn) < ks / Math.max(1, kn)) for (let i = 0; i < arr.length; i++) arr[i] = 1 - arr[i];

  // mask kecil -> kanvas abu-abu -> diperbesar halus ke ukuran foto
  const mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
  const mctx = mc.getContext("2d")!;
  const mid = mctx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) {
    const v = Math.max(0, Math.min(255, Math.round(arr[i] * 255)));
    mid.data[i * 4] = v; mid.data[i * 4 + 1] = v; mid.data[i * 4 + 2] = v; mid.data[i * 4 + 3] = 255;
  }
  mctx.putImageData(mid, 0, 0);
  const um = document.createElement("canvas"); um.width = w; um.height = h;
  const uctx = um.getContext("2d")!;
  uctx.imageSmoothingEnabled = true;
  uctx.imageSmoothingQuality = "high";
  uctx.drawImage(mc, 0, 0, w, h);
  const mdata = uctx.getImageData(0, 0, w, h).data;
  const rgba = base.getContext("2d")!.getImageData(0, 0, w, h).data;

  const alpha = new Uint8ClampedArray(w * h);
  let minX = w, minY = h, maxX = 0, maxY = 0, ada = false;
  for (let p = 0; p < w * h; p++) {
    const a = mdata[p * 4];
    alpha[p] = a;
    if (a > 128) {
      ada = true;
      const x = p % w, y = (p / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  const bbox: BBox = ada ? { minX, minY, maxX, maxY } : { minX: 0, minY: 0, maxX: w, maxY: h };
  const dasar: Dasar = { rgba, alpha, w, h };
  return { dasar, bbox };
}

/* ---------- persiapan haluskan kulit (dihitung sekali per foto) ---------- */
export function siapkanHalus(d: Dasar): Halus {
  const { rgba, alpha, w, h } = d;
  const n = w * h;
  const R = new Uint8ClampedArray(n), G = new Uint8ClampedArray(n), B = new Uint8ClampedArray(n);
  const sk = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) {
    const r = rgba[p * 4], g = rgba[p * 4 + 1], b = rgba[p * 4 + 2];
    R[p] = r; G[p] = g; B[p] = b;
    if (alpha[p] < 128) continue;
    const Y = 0.299 * r + 0.587 * g + 0.114 * b;
    const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    sk[p] = ramp(Cb, 77, 127, 10) * ramp(Cr, 133, 173, 10) * ramp(Y, 45, 250, 15) * 255;
  }
  const rad = Math.max(2, Math.round(Math.min(w, h) * 0.007));
  return {
    r: boxBlur(boxBlur(R, w, h, rad), w, h, rad),
    g: boxBlur(boxBlur(G, w, h, rad), w, h, rad),
    b: boxBlur(boxBlur(B, w, h, rad), w, h, rad),
    kulit: boxBlur(sk, w, h, rad),
  };
}

/* ---------- kontras + haluskan kulit, hanya pada orangnya ---------- */
/* ---------- terang/gelap + kontras + haluskan kulit, hanya pada orangnya ---------- */
export function buatPersona(d: Dasar, hl: Halus | null, kontras: number, halus: number, terang: number, bersih = 0): ImageData {
  const { rgba, alpha, w, h } = d;
  const hs = halus / 100;
  const f = 1 + kontras / 100;
  const off = terang * 1.2; // -60 .. +60
  const T = 18 + 30 * hs; // batas selisih: di atasnya dianggap tepi/detail, tidak dihaluskan
  const out = new ImageData(w, h);
  const o = out.data;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    let r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    // Hapus residu latar tanpa mengubah mask asli saat slider dikembalikan.
    const cut = bersih / 100;
    const a = Math.max(0, (alpha[p] - cut * 255) / (1 - cut));
    if (a > 0) {
      if (hl && hs > 0 && hl.kulit[p] > 0) {
        const br = hl.r[p], bg = hl.g[p], bb = hl.b[p];
        const dif = Math.max(Math.abs(r - br), Math.abs(g - bg), Math.abs(b - bb));
        if (dif < T) {
          const m = hs * (hl.kulit[p] / 255) * (1 - dif / T);
          r += (br - r) * m; g += (bg - g) * m; b += (bb - b) * m;
        }
      }
      if (kontras !== 0) {
        r = (r - 128) * f + 128; g = (g - 128) * f + 128; b = (b - 128) * f + 128;
      }
      if (terang !== 0) { r += off; g += off; b += off; }
    }
    o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = a;
  }
  return out;
}