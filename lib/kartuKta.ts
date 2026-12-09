// Membuat & mengunduh Kartu Tanda Anggota (depan + belakang) sebagai PNG resolusi tinggi,
// desain mengikuti kartu asli (gradien merah, "FEDERASI" kuning, pita hitam, dll).

export type DataKta = {
  no: string; nama: string; dept: string; masuk: string; status: string; pt: string;
  bukti?: string; alamat?: string; kota?: string; email?: string; wa?: string;
  ketua?: string; ttd?: string;
};

type Ctx = CanvasRenderingContext2D;

function muatGambar(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
async function muatFoto(url: string): Promise<HTMLImageElement> {
  const r = await fetch(url); const b = await r.blob(); const u = URL.createObjectURL(b);
  try { return await muatGambar(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}
// data URL -> langsung (andal, tak mencemari canvas); URL jarak jauh -> lewat blob
async function muatSrc(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try { return src.startsWith("data:") ? await muatGambar(src) : await muatFoto(src); }
  catch { return null; }
}
function rr(x: Ctx, X: number, Y: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
}
function potong(x: Ctx, t: string, max: number) {
  if (x.measureText(t).width <= max) return t;
  while (t.length > 1 && x.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}
function bungkus(x: Ctx, t: string, max: number) {
  const w = t.split(" "); const ls: string[] = []; let c = "";
  for (const k of w) { const n = c ? c + " " + k : k; if (x.measureText(n).width > max && c) { ls.push(c); c = k; } else c = n; }
  if (c) ls.push(c); return ls;
}

const W = 1012, CH = 638;

function depan(x: Ctx, oy: number, d: DataKta, logo: HTMLImageElement | null, foto: HTMLImageElement | null, ttd: HTMLImageElement | null) {
  x.fillStyle = "#fff"; x.fillRect(0, oy, W, CH);
  const HH = 172;
  const g = x.createLinearGradient(0, oy, W, oy + HH);
  g.addColorStop(0, "#7a0019"); g.addColorStop(0.7, "#c8102e"); g.addColorStop(1, "#c8102e");
  x.fillStyle = g; x.fillRect(0, oy, W, HH);
  if (logo) { x.save(); x.beginPath(); x.arc(108, oy + 86, 76, 0, 7); x.closePath(); x.fillStyle = "#fff"; x.fill(); x.clip(); x.drawImage(logo, 108 - 72, oy + 86 - 72, 144, 144); x.restore(); }
  const cx = 600; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#fff"; x.font = "700 22px 'Times New Roman',serif"; x.fillText("SERIKAT BURUH TINGKAT PERUSAHAAN", cx, oy + 40);
  x.fillStyle = "#ffd400"; x.font = "800 29px 'Times New Roman',serif"; x.fillText("FEDERASI SERIKAT BURUH INDEPENDEN", cx, oy + 72);
  x.fillStyle = "#fff"; x.font = "700 21px 'Times New Roman',serif"; x.fillText("(SBTP – FSBI) " + d.pt, cx, oy + 100);
  if (d.bukti) { x.font = "600 16px 'Times New Roman',serif"; x.fillText("No. Bukti Pencatatan: " + d.bukti, cx, oy + 126); }
  x.fillStyle = "#17130f"; x.fillRect(0, oy + HH, W, 46);
  x.fillStyle = "#ffd400"; x.font = "800 25px Arial"; x.fillText("KARTU TANDA ANGGOTA", W / 2, oy + HH + 24);
  x.textAlign = "left";
  if (logo) { x.save(); x.globalAlpha = 0.07; x.drawImage(logo, W / 2 - 185, oy + 405 - 185, 370, 370); x.restore(); }
  const px = 40, py = oy + 238, pw = 206, ph = 275;
  if (foto) {
    x.save(); rr(x, px, py, pw, ph, 12); x.clip();
    const ar = foto.width / foto.height, br = pw / ph; let dw, dh, dx, dy;
    if (ar > br) { dh = ph; dw = ph * ar; dx = px - (dw - pw) / 2; dy = py; } else { dw = pw; dh = pw / ar; dx = px; dy = py - (dh - ph) / 2; }
    x.drawImage(foto, dx, dy, dw, dh); x.restore();
  } else {
    x.save(); rr(x, px, py, pw, ph, 12); x.fillStyle = "#efe9e2"; x.fill(); x.restore();
    x.fillStyle = "#b9ada0"; x.font = "600 16px Arial"; x.textAlign = "center"; x.fillText("PAS FOTO", px + pw / 2, py + ph / 2); x.textAlign = "left";
  }
  x.save(); rr(x, px, py, pw, ph, 12); x.strokeStyle = "#c8102e"; x.lineWidth = 4; x.stroke(); x.restore();
  const lx = px + pw + 34; x.textBaseline = "alphabetic";
  const F: [string, string][] = [["No. Anggota", d.no], ["Nama", d.nama], ["Departemen", d.dept], ["Masuk kerja", d.masuk], ["Status", d.status]];
  x.font = "600 22px Arial"; let lw = 0; for (const [l] of F) lw = Math.max(lw, x.measureText(l).width);
  const vx = lx + lw + 20, vmax = 700 - vx; let fy = oy + 298;
  for (const [l, v] of F) {
    x.fillStyle = "#6b6259"; x.font = "400 22px Arial"; x.fillText(l, lx, fy);
    x.fillStyle = "#17130f"; x.font = "800 24px Arial"; x.fillText(potong(x, v || "—", vmax), vx, fy); fy += 60;
  }
  // blok tanda tangan Ketua (kanan bawah)
  const scx = 843; x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.fillStyle = "#6b6259"; x.font = "400 20px Arial"; x.fillText("Ketua,", scx, oy + 398);
  if (ttd) {
    const mw = 232, mh = 128, ar = ttd.width / ttd.height;
    let w2 = mw, h2 = mw / ar; if (h2 > mh) { h2 = mh; w2 = mh * ar; }
    x.drawImage(ttd, scx - w2 / 2, oy + 410, w2, h2);
  }
  x.strokeStyle = "#9b9189"; x.lineWidth = 1; x.beginPath(); x.moveTo(scx - 110, oy + 556); x.lineTo(scx + 110, oy + 556); x.stroke();
  x.fillStyle = "#17130f"; x.font = "800 21px Arial"; x.fillText(d.ketua || "", scx, oy + 582);
  x.textAlign = "left";
  x.fillStyle = "#ffd400"; x.fillRect(0, oy + CH - 28, W, 28);
}

function belakang(x: Ctx, oy: number, d: DataKta, logo: HTMLImageElement | null) {
  x.fillStyle = "#fff"; x.fillRect(0, oy, W, CH);
  const HH = 104;
  const g = x.createLinearGradient(0, oy, W, oy + HH);
  g.addColorStop(0, "#7a0019"); g.addColorStop(0.7, "#c8102e"); g.addColorStop(1, "#c8102e");
  x.fillStyle = g; x.fillRect(0, oy, W, HH);
  x.fillStyle = "#ffd400"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 30px Arial"; x.fillText("KETENTUAN", W / 2, oy + 44);
  x.fillStyle = "#fff"; x.font = "700 18px 'Times New Roman',serif"; x.fillText("SBTP – FSBI · " + d.pt, W / 2, oy + 76);
  x.textAlign = "left";
  if (logo) { x.save(); x.globalAlpha = 0.06; x.drawImage(logo, W / 2 - 180, oy + 360 - 180, 360, 360); x.restore(); }
  const rules = [
    "Kartu ini milik anggota yang namanya tercantum dan tidak dapat dipindahtangankan.",
    "Berlaku selama masih menjadi anggota dan membayar iuran sesuai AD/ART.",
    "Wajib dikembalikan apabila keanggotaan berakhir.",
    "Kehilangan kartu segera laporkan ke sekretariat SBTP–FSBI.",
  ];
  let ry = oy + 150; x.textBaseline = "alphabetic";
  rules.forEach((t, i) => {
    x.fillStyle = "#c8102e"; x.font = "800 23px Arial"; x.fillText((i + 1) + ".", 50, ry);
    x.fillStyle = "#2a2420"; x.font = "400 23px Arial"; const ls = bungkus(x, t, W - 130);
    ls.forEach((l, j) => x.fillText(l, 88, ry + j * 32)); ry += ls.length * 32 + 16;
  });
  const fyy = oy + CH - 120; x.fillStyle = "#6b6259"; x.font = "600 20px Arial";
  const foot = [
    d.bukti ? "No. Bukti Pencatatan: " + d.bukti : "",
    [d.alamat, d.kota].filter(Boolean).join(", "),
    [d.email && "Email: " + d.email, d.wa && "WA " + d.wa].filter(Boolean).join("  ·  "),
  ].filter(Boolean);
  foot.forEach((t, i) => x.fillText(t, 50, fyy + i * 28));
  x.fillStyle = "#ffd400"; x.fillRect(0, oy + CH - 28, W, 28);
}

export async function unduhKta(d: DataKta, fotoUrl?: string | null) {
  const GAP = 28, H = CH * 2 + GAP;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); if (!x) return;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);

  const logo = await muatGambar("/logo.png").catch(() => null);
  const foto = fotoUrl ? await muatSrc(fotoUrl) : null;
  const ttd = d.ttd ? await muatSrc(d.ttd) : null;

  depan(x, 0, d, logo, foto, ttd);
  belakang(x, CH + GAP, d, logo);

  await new Promise<void>((res) => {
    c.toBlob((blob) => {
      if (blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `KTA ${d.nama || "anggota"}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      }
      res();
    }, "image/png");
  });
}
