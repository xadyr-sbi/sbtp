import { NextResponse } from "next/server";
import { peranSaya } from "@/lib/supabase/server";
import { asalSah, tolakAsal } from "@/lib/aman";
import ExcelJS from "exceljs";
import { Document, Packer, Paragraph, HeadingLevel, Table, TableRow, TableCell, TextRun, WidthType } from "docx";

export const runtime = "nodejs";
export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */
let modelCache: string | null = null;

// Pilih model yang tersedia untuk kunci ini (otomatis, agar tak tergantung nama model yang berubah).
async function pilihModel(key: string): Promise<string> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  if (modelCache) return modelCache;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
  if (!r.ok) throw new Error("GEMINI_" + r.status + ": list");
  const j = await r.json();
  const nama = (m: any) => String(m?.name || "").replace(/^models\//, "");
  const skor = (n: string) => {
    let s = 0;
    if (/flash/.test(n)) s += 100;
    if (/lite/.test(n)) s -= 30;
    if (/latest/.test(n)) s += 8;
    if (/(thinking|preview|exp|-8b)/.test(n)) s -= 20;
    if (/(embedding|imagen|image-generation|-tts|aqa|audio|veo)/.test(n)) s -= 1000;
    const v = n.match(/gemini-(\d+(?:\.\d+)?)/); if (v) s += parseFloat(v[1]) * 4;
    return s;
  };
  const urut = (j?.models || [])
    .filter((m: any) => (m?.supportedGenerationMethods || []).includes("generateContent"))
    .map(nama).filter(Boolean)
    .sort((a: string, b: string) => skor(b) - skor(a));
  if (!urut.length) throw new Error("GEMINI_404: tidak ada model");
  modelCache = urut[0];
  return modelCache;
}

async function panggil(key: string, model: string, gambar: string, mime: string, prompt: string): Promise<Response> {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: gambar } }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0 },
    }),
  });
}

async function gemini(gambar: string, mime: string, prompt: string): Promise<any> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("NO_KEY");
  let model = await pilihModel(key);
  let r = await panggil(key, model, gambar, mime, prompt);
  if (r.status === 404 && !process.env.GEMINI_MODEL) {
    modelCache = null;                 // cache basi -> pilih ulang sekali
    model = await pilihModel(key);
    r = await panggil(key, model, gambar, mime, prompt);
  }
  if (!r.ok) throw new Error("GEMINI_" + r.status + ": " + (await r.text()).slice(0, 200));
  const j = await r.json();
  const teks: string = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text).filter(Boolean).join("");
  if (!teks) throw new Error("KOSONG");
  const bersih = teks.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
  return JSON.parse(bersih);
}

const s = (x: any) => (x == null ? "" : String(x));

export async function POST(req: Request) {
  try {
    if (!asalSah(req)) return tolakAsal();
    const { peran } = await peranSaya();
    if (peran !== "pengurus") return NextResponse.json({ error: "Khusus pengurus." }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const gambar: string = body.gambar || "";
    const mime: string = /^image\/(jpeg|png|webp)$/.test(body.mime) ? body.mime : "image/jpeg";
    const format: "excel" | "word" = body.format === "word" ? "word" : "excel";
    if (!gambar || gambar.length < 100) return NextResponse.json({ error: "Gambar tidak valid." }, { status: 400 });
    if (gambar.length > 12_000_000) return NextResponse.json({ error: "Gambar terlalu besar (maks ~9 MB)." }, { status: 400 });

    if (format === "excel") {
      const prompt = `Kamu membaca foto sebuah tabel, daftar, atau formulir. Ekstrak SEMUA isinya menjadi tabel.
Kembalikan HANYA JSON dengan bentuk persis: {"baris": [["Judul Kolom 1","Judul Kolom 2"], ["nilai","nilai"], ...]}.
Baris pertama adalah judul kolom; setiap baris berikutnya satu baris data, urutan kolom konsisten.
Jangan menambah data yang tidak ada di foto. Sel kosong tulis "". Tanpa penjelasan di luar JSON.`;
      const data = await gemini(gambar, mime, prompt);
      const baris: any[][] = Array.isArray(data?.baris) ? data.baris : [];
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Data");
      baris.forEach((row, i) => {
        const r = ws.addRow((Array.isArray(row) ? row : [row]).map(s));
        if (i === 0) r.font = { bold: true };
      });
      ws.columns.forEach((col) => {
        let max = 10;
        col.eachCell?.({ includeEmpty: true }, (c) => { const n = String(c.value ?? "").length; if (n > max) max = n; });
        col.width = Math.min(50, max + 2);
      });
      if (baris.length) ws.getRow(1).eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } }; });
      const buf = await wb.xlsx.writeBuffer();
      return new NextResponse(Buffer.from(buf as ArrayBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="foto-excel.xlsx"',
        },
      });
    }

    // WORD
    const prompt = `Kamu membaca foto sebuah dokumen (surat, catatan, atau pengumuman). Ekstrak isinya dengan rapi.
Kembalikan HANYA JSON: {"blok": [ ... ]} di mana tiap elemen salah satu dari:
{"tipe":"judul","teks":"..."}, {"tipe":"subjudul","teks":"..."}, {"tipe":"paragraf","teks":"..."},
{"tipe":"tabel","baris":[["kolom1","kolom2"],["sel","sel"]]} untuk tabel di foto (tulis ulang rapi).
Pertahankan urutan sesuai dokumen. Jangan mengarang isi. Tanpa teks di luar JSON.`;
    const data = await gemini(gambar, mime, prompt);
    const blok: any[] = Array.isArray(data?.blok) ? data.blok : [];
    const anak: (Paragraph | Table)[] = [];
    for (const b of blok) {
      if (b?.tipe === "tabel" && Array.isArray(b.baris)) {
        const rows: any[][] = b.baris.filter((r: any) => Array.isArray(r));
        if (!rows.length) continue;
        const ncol = Math.max(...rows.map((r) => r.length));
        anak.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: rows.map((r, ri) => new TableRow({
            children: Array.from({ length: ncol }, (_, ci) => new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: s(r[ci]), bold: ri === 0 })] })],
            })),
          })),
        }));
        anak.push(new Paragraph({ text: "" }));
      } else {
        const t = s(b?.teks);
        if (b?.tipe === "judul") anak.push(new Paragraph({ text: t, heading: HeadingLevel.HEADING_1 }));
        else if (b?.tipe === "subjudul") anak.push(new Paragraph({ text: t, heading: HeadingLevel.HEADING_2 }));
        else anak.push(new Paragraph({ children: [new TextRun(t)] }));
      }
    }
    if (!anak.length) anak.push(new Paragraph({ children: [new TextRun("(Tidak ada teks terbaca)")] }));
    const doc = new Document({ sections: [{ children: anak }] });
    const buf = await Packer.toBuffer(doc);
    return new NextResponse(Buffer.from(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": 'attachment; filename="foto-word.docx"',
      },
    });
  } catch (e) {
    const m = (e as Error).message || "";
    if (m === "NO_KEY") return NextResponse.json({ error: "Kunci Gemini belum dipasang di server. Hubungi admin." }, { status: 503 });
    if (m === "KOSONG") return NextResponse.json({ error: "Tidak ada yang bisa dibaca dari foto. Coba foto yang lebih jelas dan terang." }, { status: 422 });
    if (e instanceof SyntaxError) return NextResponse.json({ error: "Hasil AI tidak terbaca. Coba lagi." }, { status: 502 });
    if (m.startsWith("GEMINI_404")) return NextResponse.json({ error: "Model AI tidak ditemukan. Set GEMINI_MODEL ke model terbaru." }, { status: 502 });
    if (m.startsWith("GEMINI_")) return NextResponse.json({ error: "Layanan AI sedang sibuk atau menolak. Coba lagi sebentar." }, { status: 502 });
    return NextResponse.json({ error: "Gagal memproses: " + m.slice(0, 160) }, { status: 500 });
  }
}
