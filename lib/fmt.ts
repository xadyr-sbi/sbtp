export const BLNF = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
export const ROM = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII"];

export const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const rp = (n: unknown) => "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID");
export const num = (n: unknown) => (Number(n) || 0).toLocaleString("id-ID");
export const pad = (n: number) => String(n).padStart(2, "0");
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const tglID = (s?: string | null) => {
  if (!s) return "";
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${+m[3]} ${BLNF[+m[2] - 1]} ${m[1]}` : String(s);
};
export const tglS = (s?: string | null) => {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : s || "";
};
export const lokal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const waNum = (v?: string | null) => {
  let d = String(v || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 10 ? d : "";
};
export const waLink = (v: string | null | undefined, text?: string) => {
  const n = waNum(v);
  return n ? `https://wa.me/${n}${text ? "?text=" + encodeURIComponent(text) : ""}` : "";
};
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const csv = (rows: unknown[][]) =>
  "﻿" + rows.map((r) => r.map((c) => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(";")).join("\r\n");
export function unduh(name: string, data: BlobPart, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
export const ukuran = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
export const jkPendek = (jk?: string | null) => {
  const j = String(jk || "").toLowerCase();
  return j.startsWith("p") || j === "female" ? "P" : j.startsWith("l") || j === "male" ? "L" : "";
};

export function resizeImage(file: File, w: number, h: number, type = "image/jpeg"): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const W = img.width, H = img.height, c = document.createElement("canvas");
      if (h) {
        const r = w / h, ir = W / H;
        let sx = 0, sy = 0, sw = W, sh = H;
        if (ir > r) { sw = H * r; sx = (W - sw) / 2; } else { sh = W / r; sy = (H - sh) / 2; }
        c.width = w; c.height = h;
        c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      } else {
        const k = Math.min(1, w / W);
        c.width = W * k; c.height = H * k;
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      }
      URL.revokeObjectURL(img.src);
      res(c.toDataURL(type, 0.82));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

export const acak = (n = 6) => {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = new Uint32Array(n);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => A[x % A.length]).join("");
};
