"use client";
// Pembuat PDF untuk Tools (rekap lembur & perkiraan pesangon) + kirim ke WhatsApp.
import type { jsPDF as JsPDF } from "jspdf";
import type { Kasus, Kategori, Entri } from "./catatanInternal";
import type { Org, Keluhan } from "./types";

type Mod = { jsPDF: typeof JsPDF; autoTable: (d: JsPDF, o: Record<string, unknown>) => void };
let mod: Mod | null = null;
let logo: string | null = null;

/** Muat pustaka PDF & logo lebih dulu (dipanggil saat halaman dibuka), supaya tombol kirim tetap instan. */
export async function siapkanPdf() {
  if (!mod) {
    const [a, b] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
    mod = { jsPDF: a.jsPDF, autoTable: b.autoTable as unknown as Mod["autoTable"] };
  }
  if (!logo) {
    try {
      const r = await fetch("/logo.png");
      const bl = await r.blob();
      logo = await new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = no; f.readAsDataURL(bl); });
    } catch { logo = null; }
  }
  return true;
}
export const pdfSiap = () => !!mod;

const MERAH: [number, number, number] = [200, 16, 46];
const rp = (n: number) => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const hariIni = () => { const d = new Date(); return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
const tglP = (s?: string) => { if (!s) return "-"; const [y, m, d] = s.split("-"); return `${+d} ${BULAN[+m - 1]} ${y}`; };

function dokumen(org: Org, judul: string, sub?: string) {
  const { jsPDF } = mod as Mod;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const L = 16, R = 194;
  if (logo) doc.addImage(logo, "PNG", L, 11, 22, 22);
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "bold"); doc.setFontSize(12.5);
  doc.text("SERIKAT BURUH TINGKAT PERUSAHAAN", 42, 16);
  doc.setTextColor(...MERAH); doc.text("FEDERASI SERIKAT BURUH INDEPENDEN (SBTP – FSBI)", 42, 21.5);
  doc.setTextColor(20, 20, 20); doc.setFontSize(10.5); doc.text((org.pt || "").toUpperCase(), 42, 27);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(80, 80, 80);
  doc.text(`No. Bukti Pencatatan ${org.bukti || "-"}${org.alamat ? " · " + org.alamat : ""}`, 42, 31.5, { maxWidth: R - 42 });
  doc.setDrawColor(...MERAH); doc.setLineWidth(0.9); doc.line(L, 36, R, 36);
  doc.setDrawColor(20, 20, 20); doc.setLineWidth(0.2); doc.line(L, 37.2, R, 37.2);
  doc.setTextColor(20, 20, 20); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(judul, 105, 47, { align: "center" });
  if (sub) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(sub, 105, 52.5, { align: "center" }); }
  return { doc, y: sub ? 58 : 53, L, R };
}

function tabelInfo(doc: JsPDF, y: number, baris: [string, string][]) {
  (mod as Mod).autoTable(doc, {
    startY: y, body: baris, theme: "plain", margin: { left: 16, right: 16 },
    styles: { fontSize: 9.5, cellPadding: { top: 1.1, bottom: 1.1, left: 0, right: 2 }, textColor: [20, 20, 20] },
    columnStyles: { 0: { cellWidth: 46, textColor: [90, 90, 90] }, 1: { fontStyle: "bold" } },
  });
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

function tabelUtama(doc: JsPDF, y: number, head: string[], body: (string | number)[][], foot: (string | number)[], kanan: number[]) {
  const cs: Record<number, Record<string, unknown>> = {};
  kanan.forEach((i) => (cs[i] = { halign: "right" }));
  (mod as Mod).autoTable(doc, {
    startY: y, head: [head], body, foot: [foot], theme: "grid", margin: { left: 16, right: 16 },
    styles: { fontSize: 9.2, cellPadding: 2, lineColor: [210, 205, 198], lineWidth: 0.2, textColor: [20, 20, 20], valign: "middle" },
    headStyles: { fillColor: MERAH, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [245, 240, 232], textColor: [20, 20, 20], fontStyle: "bold" },
    columnStyles: cs,
    didParseCell: (d: { section: string; column: { index: number }; cell: { styles: Record<string, unknown> } }) => {
      if ((d.section === "head" || d.section === "foot") && kanan.includes(d.column.index)) d.cell.styles.halign = "right";
    },
  });
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

function catatan(doc: JsPDF, y: number, teks: string[]) {
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); doc.setTextColor(90, 90, 90);
  let yy = y;
  for (const t of teks) {
    const ln = doc.splitTextToSize("• " + t, 178);
    if (yy + ln.length * 3.8 > 282) { doc.addPage(); yy = 20; }
    doc.text(ln, 16, yy);
    yy += ln.length * 3.8 + 0.8;
  }
  return yy;
}

function kaki(doc: JsPDF, alamat: string) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(130, 130, 130);
    doc.text(`Dibuat dengan Tools SBTP-FSBI · ${alamat} · ${hariIni()}`, 16, 290);
    doc.text(`Hal. ${i}/${n}`, 194, 290, { align: "right" });
  }
}

export function pdfCatatanInternal(org:Org, k:Kasus, kat:Kategori|undefined, log:Entri[]) {
  const {doc,y}=dokumen(org,"CATATAN INTERNAL PENGURUS",k.nomor+"  |  Rahasia");
  const bagian=(judul:string)=>[{content:judul,colSpan:2,styles:{
    fillColor:[248,237,240],textColor:MERAH,fontStyle:"bold",fontSize:10,
  }}];
  const body=[
    bagian("Data kasus"),
    ["Karyawan",k.nama+" ("+k.no_staff+")"],
    ["Departemen",k.dept],["Tanggal kejadian",tglP(k.tgl)],
    ["Judul",k.judul],["Kelompok",kat?.kelompok || "-"],["Kategori",kat?.nama || "-"],
    ["Prioritas",k.prioritas],["Status terakhir",k.status],
    ...log.flatMap((e,i)=>[
      bagian(i?"Tindak lanjut "+i:"Catatan awal"),
      ["Dicatat oleh",e.petugas],
      ["Waktu",new Date(e.waktu).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})+" WIB"],
      ["Status",e.status],
      ...(e.kronologi?[["Kronologi",e.kronologi]]:[]),
      ...(e.tindakan?[["Tindakan",e.tindakan]]:[]),
      ...(e.hasil?[["Hasil",e.hasil]]:[]),
    ]),
  ];
  (mod as Mod).autoTable(doc,{
    startY:y,body,theme:"plain",margin:{left:16,right:16,top:18,bottom:18},
    styles:{fontSize:10,cellPadding:2,overflow:"linebreak",textColor:[25,25,25]},
    columnStyles:{0:{cellWidth:44,textColor:[88,88,88]}},rowPageBreak:"avoid",
  });
  kaki(doc,"fsbimadiun.or.id");
  return doc;
}

export function pdfKaryawan(org: Org, bagian: [string, [string, string | null][]][]) {
  const { doc, y, L, R } = dokumen(org, "DATA KARYAWAN", "Dokumen internal pengurus");
  const body = bagian.flatMap(([judul, baris]) => [
    [{ content: judul.toUpperCase(), colSpan: 2, styles: {
      fillColor: [248, 237, 240], textColor: MERAH, fontStyle: "bold", fontSize: 9,
    } }],
    ...baris.map(([label, nilai]) => [label, String(nilai ?? "").trim() || "-"]),
  ]);
  (mod as Mod).autoTable(doc, {
    startY: y, body, theme: "plain", margin: { left: L, right: 210 - R, bottom: 18 },
    styles: { fontSize: 10.5, cellPadding: 2.3, textColor: [30, 30, 30], overflow: "linebreak" },
    columnStyles: { 0: { cellWidth: 52, textColor: [85, 85, 85] }, 1: { fontStyle: "bold" } },
    rowPageBreak: "avoid",
  });
  kaki(doc, "fsbimadiun.or.id");
  return doc;
}

// ---------------- rekap lembur ----------------
export type BarisLembur = { tgl: string; jenis: string; jam: string; ctt?: string; rp: number };
export function pdfLembur(o: {
  org: Org; judul: string; periode: string; nama: string; pola: number; pokok: number; tmk: number;
  dasar: number; pakai75: boolean; sejam: number; baris: BarisLembur[]; totJam: string; total: number;
}) {
  const { doc, y } = dokumen(o.org, "REKAP UPAH LEMBUR", o.judul);
  let yy = tabelInfo(doc, y, [
    ...(o.nama ? [["Nama / No. Staff", o.nama] as [string, string]] : []),
    ["Periode", o.periode],
    ["Pola kerja", `${o.pola} hari kerja seminggu`],
    ["Upah pokok", rp(o.pokok)],
    ["Tunjangan masa kerja", rp(o.tmk)],
    ["Upah sejam", `${rp(o.sejam)}  (${rp(o.dasar)}${o.pakai75 ? ", 75% total upah" : ""} ÷ 173)`],
  ]);
  yy = tabelUtama(doc, yy + 3,
    ["No", "Tanggal", "Jenis hari", "Jam", "Upah lembur"],
    o.baris.map((b, i) => [i + 1, b.tgl + (b.ctt ? `\n${b.ctt}` : ""), b.jenis, b.jam, rp(b.rp)]),
    ["", "Jumlah", "", o.totJam, rp(o.total)], [0, 3, 4]);
  catatan(doc, yy + 7, [
    "Upah sejam = 1/173 × upah sebulan (upah pokok + tunjangan masa kerja/tunjangan tetap). Hari kerja: jam pertama 1,5×, jam berikutnya 2×. Hari libur: 2× s.d. jam ke-7/8, lalu 3× dan 4× sesuai pola kerja.",
    "Dasar: UU No. 27 Tahun 2026 Pasal 115–116; tarif sama dengan PP No. 35 Tahun 2021 Pasal 31–32. Tanggal merah sesuai SKB 3 Menteri.",
    "Ini perkiraan. Cocokkan dengan slip gaji; bila ada selisih, sampaikan ke pengurus SBTP-FSBI.",
  ]);
  kaki(doc, "fsbimadiun.or.id/tools/lembur");
  return doc;
}

// ---------------- perkiraan pesangon ----------------
export function pdfPesangon(o: {
  org: Org; pkwt: boolean; masuk: string; phk: string; masa: string; pokok: number; tmk: number;
  alasan?: string; aturan?: string; baris: { k: string; rumus: string; dasar?: string; rp: number }[]; total: number;
}) {
  const { doc, y } = dokumen(o.org, o.pkwt ? "PERKIRAAN UANG KOMPENSASI PKWT" : "PERKIRAAN HAK PESANGON PHK");
  let yy = tabelInfo(doc, y, [
    [o.pkwt ? "Mulai kontrak" : "Mulai kerja", o.masuk],
    [o.pkwt ? "Kontrak berakhir" : "Tanggal PHK", o.phk],
    ["Masa kerja", o.masa],
    ["Upah pokok", rp(o.pokok)],
    ["Tunjangan masa kerja", rp(o.tmk)],
    ["Upah sebulan", rp(o.pokok + o.tmk)],
    ...(o.alasan ? [["Alasan PHK", o.alasan] as [string, string]] : []),
    ...(o.aturan ? [["Aturan dipakai", o.aturan] as [string, string]] : []),
  ]);
  yy = tabelUtama(doc, yy + 3, ["Komponen", "Perhitungan", "Dasar", "Jumlah"],
    o.baris.map((b) => [b.k, b.rumus, b.dasar || "", rp(b.rp)]), ["Perkiraan total", "", "", rp(o.total)], [3]);
  catatan(doc, yy + 7, [
    "Hak minimal menurut peraturan perundang-undangan. Bila perjanjian kerja, peraturan perusahaan, atau PKB mengatur lebih baik, ketentuan yang lebih baik yang berlaku.",
    "PHK sejak 28 Oktober 2026 memakai UU No. 27 Tahun 2026; sebelum tanggal itu memakai PP No. 35 Tahun 2021. Pajak penghasilan tidak dihitung.",
    "Alat bantu ini bukan nasihat hukum. Untuk kasus nyata, hubungi pengurus SBTP-FSBI.",
  ]);
  kaki(doc, "fsbimadiun.or.id/tools/pesangon");
  return doc;
}

// ---------------- daftar keluhan (ringkas, 2 kolom) ----------------
export function pdfDaftarKeluhan(org: Org, dari: string, sampai: string, L: Keluhan[]) {
  const sorted = [...L].sort((a, b) => a.tgl.localeCompare(b.tgl));
  const open = sorted.filter((k) => k.status !== "Selesai").length;
  const { doc, y } = dokumen(org, "DAFTAR KELUHAN ANGGOTA", `Periode: ${tglP(dari)} – ${tglP(sampai)}`);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(20, 20, 20);
  doc.text(`Keluhan masuk: ${sorted.length}      Selesai: ${sorted.length - open}      Belum selesai: ${open}`, 105, y, { align: "center" });

  const rowsOf = (k: Keluhan): Baris[] => {
    const r: Baris[] = [];
    r.push({ t: `${k.nomor || "-"} · ${tglP(k.tgl)} · ${k.status}${k.selesai ? ` (selesai ${tglP(k.selesai)})` : ""}`, b: true, red: true, sz: 7 });
    const a = (l: string, v: string, b?: boolean) => r.push({ t: `${l}: ${v || "-"}`, b: !!b, sz: 6.8 });
    a("Pelapor", k.nama + (k.no_staff ? ` · ${k.no_staff}` : ""));
    a("Dept", (k.dept || "-") + (k.posisi ? ` / ${k.posisi}` : ""));
    a("Kategori", k.kat);
    a("Judul", k.judul, true);
    a("Kronologi", k.kro || "-");
    a("Tuntutan", k.tun || "-");
    a("Tindak lanjut", k.tl || "-");
    a("PIC", k.pic || "-");
    return r;
  };

  return cetakDuaKolom(doc,y,"DAFTAR KELUHAN ANGGOTA",sorted,rowsOf,"Tidak ada keluhan pada periode ini.");
}

type Baris = { t:string; b?:boolean; red?:boolean; sz:number };

export function pdfDaftarInternal(org:Org, label:string, kasus:Kasus[], kategori:Kategori[], log:Map<string,Entri[]>) {
  const sorted=[...kasus].sort((a,b)=>a.tgl.localeCompare(b.tgl));
  if (!sorted.length) throw new Error("Tidak ada catatan.");
  const judul="DAFTAR CATATAN INTERNAL";
  const {doc,y}=dokumen(org,judul,"Periode: "+tglP(sorted[0].tgl)+" – "+tglP(sorted[sorted.length-1].tgl));
  doc.setFont("helvetica","normal"); doc.setFontSize(9.5); doc.setTextColor(20,20,20);
  doc.text("Khusus pengurus     ·     "+label+"     ·     "+sorted.length+" kasus",105,y,{align:"center"});
  const nama=new Map(kategori.map(k=>[k.id,k.nama]));
  return cetakDuaKolom(doc,y,judul,sorted,k=>{
    const r:Baris[]=[{t:k.nomor+" · "+tglP(k.tgl)+" · "+k.status,b:true,red:true,sz:7}];
    const baris=(l:string,v:string,b=false)=>r.push({t:l+": "+(v||"-"),b,sz:6.8});
    baris("Karyawan",k.nama+" · "+k.no_staff);
    baris("Dept",k.dept);
    baris("Kategori",nama.get(k.kategori)||"-");
    baris("Prioritas",k.prioritas);
    baris("Judul",k.judul,true);
    for (const e of log.get(k.id)||[]) {
      const waktu=new Date(e.waktu).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"short",timeStyle:"short"});
      r.push({t:e.petugas+" · "+waktu+" WIB · "+e.status,b:true,sz:6.8});
      if(e.kronologi) baris("Kronologi",e.kronologi);
      if(e.tindakan) baris("Tindak lanjut",e.tindakan);
      if(e.hasil) baris("Hasil",e.hasil);
    }
    return r;
  },"Tidak ada catatan.");
}

function cetakDuaKolom<T>(doc:JsPDF,y:number,judul:string,sorted:T[],rowsOf:(k:T)=>Baris[],kosong:string) {
  const yStart=y+5, colW=86, cols=[16,108], yBot=284, lh=3;
  let col=0, atas=yStart, yy=atas;
  function lanjut(){
    if (++col>1) {
      doc.addPage(); col=0; atas=20;
      doc.setFont("helvetica","bold"); doc.setFontSize(9); doc.setTextColor(...MERAH);
      doc.text(judul+" (lanjutan)",105,14,{align:"center"});
    }
    yy=atas;
  }
  if(!sorted.length){doc.setFontSize(10);doc.text(kosong,105,yStart+6,{align:"center"});}
  for (const k of sorted) {
    const rows=rowsOf(k);
    const parts=rows.map(r=>{
      doc.setFont("helvetica",r.b?"bold":"normal");doc.setFontSize(r.sz);
      return {r,lines:doc.splitTextToSize(r.t,colW) as string[]};
    });
    const tinggi=5.2+parts.reduce((sum,p)=>sum+p.lines.length*lh,0);
    if(yy>atas && yy+tinggi>yBot) lanjut();
    doc.setDrawColor(...MERAH);doc.setLineWidth(0.4);doc.line(cols[col],yy,cols[col]+colW,yy);yy+=2.6;
    for (const {r,lines} of parts) {
      for (const ln of lines) {
        if(yy>yBot){
          lanjut();
          doc.setFont("helvetica","bold");doc.setFontSize(7);doc.setTextColor(...MERAH);
          doc.text(rows[0].t.split(" · ")[0]+" (lanjutan)",cols[col],yy);
          yy+=lh;
        }
        doc.setFontSize(r.sz);doc.setFont("helvetica",r.b?"bold":"normal");
        if(r.red)doc.setTextColor(...MERAH);else doc.setTextColor(45,45,45);
        doc.text(ln,cols[col],yy);yy+=lh;
      }
    }
    yy+=2.6;
  }
  kaki(doc,"fsbimadiun.or.id");
  return doc;
}

/** Kirim PDF lewat menu Bagikan HP (pilih WhatsApp). Jika tidak didukung, PDF diunduh. */
export function kirimPdf(doc: JsPDF, nama: string, teks: string): "bagikan" | "unduh" {
  const file = new File([doc.output("blob")], nama, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    nav.share({ files: [file], title: nama.replace(/\.pdf$/, ""), text: teks }).catch(() => {});
    return "bagikan";
  }
  doc.save(nama);
  return "unduh";
}
export const unduhPdf = (doc: JsPDF, nama: string) => doc.save(nama);

// ---------------- foto ke PDF ----------------
export type Kertas = "a4" | "f4" | "foto";
export type Arah = "otomatis" | "tegak" | "datar";
const UKURAN: Record<"a4" | "f4", [number, number]> = { a4: [210, 297], f4: [215, 330] };
/** Susun halaman dari foto (JPEG). margin dalam mm. */
export function pdfFoto(hal: { data: string; w: number; h: number }[], o: { kertas: Kertas; arah: Arah; margin: number }) {
  const { jsPDF } = mod as Mod;
  let doc: JsPDF | null = null;
  for (const p of hal) {
    const m = o.margin;
    let pw: number, ph: number;
    if (o.kertas === "foto") {
      pw = p.w >= p.h ? 297 : 210;
      ph = (pw - 2 * m) * (p.h / p.w) + 2 * m;
    } else {
      const [a, b] = UKURAN[o.kertas];
      const datar = o.arah === "datar" || (o.arah === "otomatis" && p.w > p.h);
      pw = datar ? b : a; ph = datar ? a : b;
    }
    const ori = pw > ph ? "l" : "p";
    if (!doc) doc = new jsPDF({ unit: "mm", format: [pw, ph], orientation: ori, compress: true });
    else doc.addPage([pw, ph], ori);
    const aw = pw - 2 * m, ah = ph - 2 * m;
    const k = Math.min(aw / p.w, ah / p.h);
    const iw = p.w * k, ih = p.h * k;
    doc.addImage(p.data, "JPEG", (pw - iw) / 2, (ph - ih) / 2, iw, ih, undefined, "NONE");
  }
  return doc as JsPDF;
}
