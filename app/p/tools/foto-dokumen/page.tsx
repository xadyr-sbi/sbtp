"use client";

import { useRef, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { Seg } from "@/components/Alat";
import { resizeImage } from "@/lib/fmt";

export default function FotoDokumen() {
  const [preview, setPreview] = useState("");
  const [b64, setB64] = useState("");
  const [format, setFormat] = useState<"excel" | "word">("excel");
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState("");
  const inp = useRef<HTMLInputElement>(null);

  async function pilih(f: File) {
    setErr("");
    try {
      const dataUrl = await resizeImage(f, 2000, 0, "image/jpeg");
      setPreview(dataUrl);
      setB64(dataUrl.split(",")[1] || "");
    } catch {
      toast("Gagal membaca foto.");
    }
  }

  async function proses() {
    if (!b64 || sibuk) return;
    setSibuk(true); setErr("");
    try {
      const res = await fetch("/api/foto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gambar: b64, mime: "image/jpeg", format }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErr(j.error || "Gagal memproses foto. Coba lagi.");
        return;
      }
      const blob = await res.blob();
      const nama = format === "excel" ? "foto-excel.xlsx" : "foto-word.docx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = nama;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast("Berhasil! " + nama + " diunduh.");
    } catch {
      setErr("Gagal terhubung ke server. Periksa koneksi.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <PBand judul="Foto → Excel / Word" sub="Ubah foto daftar atau dokumen jadi file rapi" />
      <main className="page">
        <section className="card">
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) pilih(f); }}
          >
            {preview
              ? <img src={preview} alt="" style={{ width: 54, height: 54, objectFit: "cover", borderRadius: 8, flex: "none" }} />
              : <span className="ico r"><Ikon n="up" s={20} /></span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              {preview
                ? <><b>Foto siap diproses</b><br /><span className="small mut">Ketuk untuk ganti foto</span></>
                : <><b>Ambil atau pilih foto</b><br /><span className="small mut">JPG/PNG — daftar, formulir, atau dokumen</span></>}
            </span>
            <span className="btn s">{preview ? "Ganti" : "Pilih"}</span>
            <input ref={inp} type="file" accept="image/*" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) pilih(f); e.target.value = ""; }} />
          </label>

          <div style={{ marginTop: 14 }}>
            <Seg value={format} onChange={setFormat} label="Jadikan" opsi={[{ v: "excel", l: "📊 Excel" }, { v: "word", l: "📄 Word" }]} />
          </div>

          <button className="btn full p" style={{ marginTop: 14 }} disabled={!b64 || sibuk} onClick={proses}>
            {sibuk ? "Memproses…" : "✨ Ubah Sekarang"}
          </button>

          {err && <p className="small" style={{ color: "var(--red2)", marginTop: 10 }}>{err.replace(/gemini/gi, "AI")}</p>}

          <p className="small mut" style={{ marginTop: 12, lineHeight: 1.5 }}>
            {format === "excel"
              ? "Foto tabel/daftar/formulir → file Excel rapi per kolom."
              : "Foto dokumen → file Word; bila ada tabel di foto, ditulis ulang rapi sebagai tabel."}
            {" "}Dibaca oleh AI — hasil tetap perlu diperiksa sebelum dipakai.
          </p>
        </section>
      </main>
    </>
  );
}
