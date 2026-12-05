"use client";
// Olah foto di HP: putar, kemiringan, potong 4 sudut (perspektif), filter scan, kompres JPEG.

export type Titik = { x: number; y: number }; // 0..1 terhadap gambar yang sudah diputar
export const SUDUT_PENUH: Titik[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
export type Filter = "asli" | "dokumen" | "hp" | "abu";
export type Mutu = "kecil" | "sedang" | "tinggi";
export const MUTU: Record<Mutu, { sisi: number; q: number; l: string }> = {
  kecil: { sisi: 1240, q: 0.6, l: "Kecil" },
  sedang: { sisi: 1650, q: 0.72, l: "Sedang" },
  tinggi: { sisi: 2200, q: 0.85, l: "Tinggi" },
};
export type Atur = { rot: number; tilt: number; sudut: Titik[]; filter: Filter };

export function kanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
const ctx2 = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;

type Sumber = CanvasImageSource & { width: number; height: number };
export async function dekode(b: Blob): Promise<Sumber> {
  if (typeof createImageBitmap === "function") {
    try { return await createImageBitmap(b, { imageOrientation: "from-image" } as ImageBitmapOptions); } catch { /* pakai cara lama */ }
  }
  return await new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error("Foto tidak bisa dibaca"));
    i.src = URL.createObjectURL(b);
  });
}
const keBlob = (c: HTMLCanvasElement, q = 0.92) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Gagal memproses foto"))), "image/jpeg", q));

/** Simpan salinan foto yang sudah dikecilkan (maks 2400 px) supaya HP tidak berat. */
export async function siapkanSumber(file: Blob, maks = 2400) {
  const bmp = await dekode(file);
  const k = Math.min(1, maks / Math.max(bmp.width, bmp.height));
  const c = kanvas(bmp.width * k, bmp.height * k);
  const x = ctx2(c);
  x.imageSmoothingQuality = "high";
  x.drawImage(bmp, 0, 0, c.width, c.height);
  if ("close" in bmp && typeof bmp.close === "function") bmp.close();
  return { blob: await keBlob(c), w: c.width, h: c.height };
}

/** Putar gambar (derajat, boleh pecahan). Sudut kosong diisi putih. */
export function putar(src: Sumber, deg: number) {
  const w = src.width, h = src.height;
  const r = (deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(r)), sin = Math.abs(Math.sin(r));
  const c = kanvas(w * cos + h * sin, w * sin + h * cos);
  const x = ctx2(c);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2);
  x.rotate(r);
  x.imageSmoothingQuality = "high";
  x.drawImage(src, -w / 2, -h / 2, w, h);
  return c;
}

export const sudutPenuh = (q: Titik[]) => q.every((t, i) => Math.abs(t.x - SUDUT_PENUH[i].x) < 1e-3 && Math.abs(t.y - SUDUT_PENUH[i].y) < 1e-3);

/** Homografi kotak satuan -> segi empat (Heckbert). (0,0)->p0, (1,0)->p1, (1,1)->p2, (0,1)->p3 */
export function kotakKeSegiEmpat(p: { x: number; y: number }[]) {
  const [p0, p1, p2, p3] = p;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y;
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
    return { a: p1.x - p0.x, b: p3.x - p0.x, c: p0.x, d: p1.y - p0.y, e: p3.y - p0.y, f: p0.y, g: 0, h: 0 };
  }
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return { a: p1.x - p0.x + g * p1.x, b: p3.x - p0.x + h * p3.x, c: p0.x, d: p1.y - p0.y + g * p1.y, e: p3.y - p0.y + h * p3.y, f: p0.y, g, h };
}

/** Potong mengikuti 4 sudut dan luruskan (perspektif), hasil maksimal `maksSisi` px. */
export function luruskan(src: HTMLCanvasElement, q: Titik[], maksSisi: number) {
  const W = src.width, H = src.height;
  const P = q.map((t) => ({ x: t.x * W, y: t.y * H }));
  const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.y - b.y);
  let ow = (jarak(P[0], P[1]) + jarak(P[3], P[2])) / 2;
  let oh = (jarak(P[0], P[3]) + jarak(P[1], P[2])) / 2;
  const k = Math.min(1, maksSisi / Math.max(ow, oh, 1));
  ow = Math.max(8, Math.round(ow * k));
  oh = Math.max(8, Math.round(oh * k));
  const out = kanvas(ow, oh);
  const xo = ctx2(out);
  if (sudutPenuh(q)) {
    xo.imageSmoothingQuality = "high";
    xo.drawImage(src, 0, 0, W, H, 0, 0, ow, oh);
    return out;
  }
  const M = kotakKeSegiEmpat(P);
  const sd = ctx2(src).getImageData(0, 0, W, H).data;
  const od = xo.createImageData(ow, oh);
  const o = od.data;
  let n = 0;
  for (let j = 0; j < oh; j++) {
    const v = (j + 0.5) / oh;
    for (let i = 0; i < ow; i++, n += 4) {
      const u = (i + 0.5) / ow;
      const den = M.g * u + M.h * v + 1;
      let x = (M.a * u + M.b * v + M.c) / den - 0.5;
      let y = (M.d * u + M.e * v + M.f) / den - 0.5;
      if (x < 0) x = 0; else if (x > W - 1.001) x = W - 1.001;
      if (y < 0) y = 0; else if (y > H - 1.001) y = H - 1.001;
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
      const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      o[n] = sd[i00] * w00 + sd[i10] * w10 + sd[i01] * w01 + sd[i11] * w11;
      o[n + 1] = sd[i00 + 1] * w00 + sd[i10 + 1] * w10 + sd[i01 + 1] * w01 + sd[i11 + 1] * w11;
      o[n + 2] = sd[i00 + 2] * w00 + sd[i10 + 2] * w10 + sd[i01 + 2] * w01 + sd[i11 + 2] * w11;
      o[n + 3] = 255;
    }
  }
  xo.putImageData(od, 0, 0);
  return out;
}

/** Perkiraan latar kertas (terang, tanpa tulisan) untuk menghapus bayangan. */
function latar(c: HTMLCanvasElement) {
  const W = c.width, H = c.height;
  let cur: HTMLCanvasElement = c;
  const tgt = 40;
  while (Math.max(cur.width, cur.height) > tgt * 2) {
    const n = kanvas(Math.max(tgt, cur.width / 2), Math.max(tgt * (cur.height / cur.width), cur.height / 2));
    const x = ctx2(n);
    x.imageSmoothingQuality = "high";
    x.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  const sw = cur.width, sh = cur.height;
  const sx = ctx2(cur);
  const a = sx.getImageData(0, 0, sw, sh);
  const s = a.data, m = new Uint8ClampedArray(s.length);
  const R = 2; // ambil yang paling terang di sekitar -> tulisan hilang, tinggal kertas
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let r = 0, g = 0, b = 0;
    for (let yy = Math.max(0, y - R); yy <= Math.min(sh - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(sw - 1, x + R); xx++) {
      const k = (yy * sw + xx) * 4;
      if (s[k] > r) r = s[k]; if (s[k + 1] > g) g = s[k + 1]; if (s[k + 2] > b) b = s[k + 2];
    }
    const k = (y * sw + x) * 4;
    m[k] = r; m[k + 1] = g; m[k + 2] = b; m[k + 3] = 255;
  }
  a.data.set(m);
  sx.putImageData(a, 0, 0);
  const big = kanvas(W, H);
  const bx = ctx2(big);
  bx.imageSmoothingEnabled = true;
  bx.imageSmoothingQuality = "high";
  bx.drawImage(cur, 0, 0, W, H);
  return bx.getImageData(0, 0, W, H).data;
}

/** Filter: asli, dokumen (kertas putih, bayangan hilang), hp (hitam-putih tegas), abu (abu-abu). */
export function saring(c: HTMLCanvasElement, f: Filter) {
  if (f === "asli") return c;
  const x = ctx2(c);
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  if (f === "abu") {
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = l;
    }
  } else {
    const bg = latar(c);
    for (let i = 0; i < d.length; i += 4) {
      let r = (d[i] / Math.max(bg[i], 24)) * 255;
      let g = (d[i + 1] / Math.max(bg[i + 1], 24)) * 255;
      let b = (d[i + 2] / Math.max(bg[i + 2], 24)) * 255;
      if (f === "hp") {
        let l = 0.299 * r + 0.587 * g + 0.114 * b;
        l = l >= 205 ? 255 : l <= 115 ? 0 : ((l - 115) / 90) * 255;
        d[i] = d[i + 1] = d[i + 2] = l;
      } else {
        // kontras sedang, putihkan kertas
        r = (r - 28) * 1.13; g = (g - 28) * 1.13; b = (b - 28) * 1.13;
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function kecilkan(c: HTMLCanvasElement, sisi: number, q = 0.72) {
  const k = Math.min(1, sisi / Math.max(c.width, c.height));
  const t = kanvas(c.width * k, c.height * k);
  const x = ctx2(t);
  x.imageSmoothingQuality = "high";
  x.drawImage(c, 0, 0, t.width, t.height);
  return t.toDataURL("image/jpeg", q);
}

/** Proses lengkap satu halaman. */
export async function olah(sumber: Blob, a: Atur, mutu: Mutu, sisiPratinjau?: number) {
  const bmp = await dekode(sumber);
  const o = putar(bmp, a.rot + a.tilt);
  if ("close" in bmp && typeof bmp.close === "function") bmp.close();
  const sisi = sisiPratinjau || MUTU[mutu].sisi;
  const c = luruskan(o, a.sudut, sisi);
  saring(c, a.filter);
  if (sisiPratinjau) return { data: c.toDataURL("image/jpeg", 0.8), w: c.width, h: c.height, thumb: "" };
  return { data: c.toDataURL("image/jpeg", MUTU[mutu].q), w: c.width, h: c.height, thumb: kecilkan(c, 420) };
}

/** Pas foto KTA: potong 3x4 dari gambar (sudah diputar) dengan zoom & geser, hasil 300x400 JPEG. */
export function potongKta(src: HTMLCanvasElement, zoom: number, ox: number, oy: number, W = 300, H = 400) {
  const c = kanvas(W, H);
  gambarKta(c, src, zoom, ox, oy);
  return c.toDataURL("image/jpeg", 0.82);
}
/** Gambar sumber ke kanvas bingkai 3:4. ox/oy = geser dalam satuan lebar/tinggi bingkai (0 = tengah). */
export function gambarKta(c: HTMLCanvasElement, src: HTMLCanvasElement, zoom: number, ox: number, oy: number) {
  const W = c.width, H = c.height;
  const dasar = Math.max(W / src.width, H / src.height);
  const k = dasar * zoom;
  const dw = src.width * k, dh = src.height * k;
  const x = ctx2(c);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, W, H);
  x.imageSmoothingQuality = "high";
  x.drawImage(src, (W - dw) / 2 + ox * W, (H - dh) / 2 + oy * H, dw, dh);
}
/** Batas geser agar foto selalu menutupi bingkai. */
export function batasGeser(src: { width: number; height: number }, zoom: number, W = 3, H = 4) {
  const dasar = Math.max(W / src.width, H / src.height);
  const dw = src.width * dasar * zoom, dh = src.height * dasar * zoom;
  return { mx: Math.max(0, (dw - W) / 2 / W), my: Math.max(0, (dh - H) / 2 / H) };
}
