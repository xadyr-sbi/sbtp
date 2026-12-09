// Membuat & mengunduh Kartu Tanda Anggota sebagai gambar PNG resolusi tinggi (ukuran kartu ID ~300dpi).

export type DataKta = { no: string; nama: string; dept: string; masuk: string; status: string; pt: string };

function muatGambar(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

// Foto bisa lintas-asal (Supabase storage) → ambil via fetch lalu jadikan blob URL (sama-asal) agar kanvas tidak "tercemar".
async function muatFoto(url: string): Promise<HTMLImageElement> {
  const r = await fetch(url);
  const b = await r.blob();
  const u = URL.createObjectURL(b);
  try {
    return await muatGambar(u);
  } finally {
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
}

function rr(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}

export async function unduhKta(d: DataKta, fotoUrl?: string | null) {
  const W = 1012, H = 638;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  if (!x) return;

  x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
  x.strokeStyle = "#e4ddd4"; x.lineWidth = 2; x.strokeRect(1, 1, W - 2, H - 2);

  const logo = await muatGambar("/logo.png").catch(() => null);

  // pita merah atas
  x.fillStyle = "#c8102e"; x.fillRect(0, 0, W, 132);
  if (logo) {
    x.save();
    x.beginPath(); x.arc(78, 66, 46, 0, 7); x.closePath();
    x.fillStyle = "#fff"; x.fill(); x.clip();
    x.drawImage(logo, 32, 20, 92, 92);
    x.restore();
  }
  x.fillStyle = "#fff"; x.textBaseline = "middle"; x.textAlign = "left";
  x.font = "700 22px Arial"; x.fillText("SERIKAT BURUH TINGKAT PERUSAHAAN", 150, 38);
  x.font = "800 27px Arial"; x.fillText("FEDERASI SERIKAT BURUH INDEPENDEN", 150, 68);
  x.font = "700 20px Arial"; x.fillText("(SBTP – FSBI) · " + d.pt, 150, 98);

  // strip judul
  x.fillStyle = "#f5c400"; x.fillRect(0, 132, W, 46);
  x.fillStyle = "#17130f"; x.font = "800 24px Arial"; x.textAlign = "center";
  x.fillText("KARTU TANDA ANGGOTA", W / 2, 156); x.textAlign = "left";

  // watermark
  if (logo) { x.save(); x.globalAlpha = 0.06; x.drawImage(logo, W - 360, H - 360, 420, 420); x.restore(); }

  // foto
  let f: HTMLImageElement | null = null;
  if (fotoUrl) { f = await muatFoto(fotoUrl).catch(() => null); }
  if (f) {
    x.save(); rr(x, 60, 214, 160, 210, 14); x.clip();
    const ar = f.width / f.height, boxar = 160 / 210;
    let dw: number, dh: number, dx: number, dy: number;
    if (ar > boxar) { dh = 210; dw = 210 * ar; dx = 60 - (dw - 160) / 2; dy = 214; }
    else { dw = 160; dh = 160 / ar; dx = 60; dy = 214 - (dh - 210) / 2; }
    x.drawImage(f, dx, dy, dw, dh); x.restore();
  } else {
    x.save(); rr(x, 60, 214, 160, 210, 14); x.fillStyle = "#f1ece6"; x.fill(); x.restore();
    x.fillStyle = "#b9ada0"; x.font = "600 16px Arial"; x.textAlign = "center";
    x.fillText("PAS FOTO", 140, 320); x.textAlign = "left";
  }
  x.save(); rr(x, 60, 214, 160, 210, 14); x.strokeStyle = "#c8102e"; x.lineWidth = 3; x.stroke(); x.restore();

  // field
  const fx = 270;
  const fields: [string, string][] = [
    ["No. Anggota", d.no], ["Nama", d.nama], ["Departemen", d.dept], ["Masuk kerja", d.masuk], ["Status", d.status],
  ];
  let fy = 224;
  for (const [l, v] of fields) {
    x.fillStyle = "#8a8070"; x.font = "600 17px Arial"; x.fillText(l.toUpperCase(), fx, fy);
    x.fillStyle = "#17130f"; x.font = "800 27px Arial"; x.fillText(v || "—", fx, fy + 30);
    fy += 78;
  }

  // aksen bawah
  x.fillStyle = "#c8102e"; x.fillRect(0, H - 14, W, 14);
  x.fillStyle = "#f5c400"; x.fillRect(0, H - 14, W * 0.4, 14);
  x.fillStyle = "#8a8070"; x.font = "600 15px Arial";
  x.fillText("sbtp.vercel.app · Berlaku selama menjadi anggota", 60, H - 34);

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
