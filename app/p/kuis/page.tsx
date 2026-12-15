"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { bacaSoalKuis } from "@/lib/excel";
import { demoDetak } from "@/lib/detak";

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const dtID = (s?: string | null) => {
  if (!s) return "—";
  const d = new Date(s);
  return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

type Kuis = { id: string; judul: string; waktu_soal: number; mulai: string | null; aktif_sampai: string | null; hadiah1: string | null; hadiah2: string | null; hadiah3: string | null; aktif: boolean; nilai_mode: string | null; dibuat: string; kuis_soal?: { count: number }[]; kuis_skor?: { count: number }[] };
type Soal = { id: string; urutan: number; pertanyaan: string; opsi: string[]; jawaban: number };
type Skor = { nama: string; poin: number; benar: number };
const KEY = ["A", "B", "C", "D"];

export default function HalKuis() {
  const [list, setList] = useState<Kuis[]>([]);
  const [sel, setSel] = useState<Kuis | null>(null);
  const [soal, setSoal] = useState<Soal[]>([]);
  const [skor, setSkor] = useState<Skor[]>([]);

  // form kuis baru
  const [judul, setJudul] = useState("");
  const [waktu, setWaktu] = useState("20");
  const demoStop = useRef<null | (() => void)>(null);
  function cobaSuara() { if (demoStop.current) demoStop.current(); demoStop.current = demoDetak(12); }
  const [mulai, setMulai] = useState("");
  const [sampai, setSampai] = useState("");
  const [h1, setH1] = useState(""); const [h2, setH2] = useState(""); const [h3, setH3] = useState("");
  // form soal
  const [q, setQ] = useState(""); const [opsi, setOpsi] = useState(["", "", "", ""]); const [jwb, setJwb] = useState(0);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    const { data } = await sb().from("kuis").select("*, kuis_soal(count), kuis_skor(count)").order("dibuat", { ascending: false });
    setList((data as Kuis[]) || []);
  }, []);
  useEffect(() => { muat().catch((e) => toast(e.message)); }, [muat]);

  async function buka(k: Kuis) {
    setSel(k);
    let sq = sb().from("kuis_skor").select("nama,poin,benar").eq("kuis_id", k.id);
    sq = k.nilai_mode === "benar"
      ? sq.order("benar", { ascending: false }).order("poin", { ascending: false }).order("selesai_at", { ascending: true })
      : sq.order("poin", { ascending: false }).order("selesai_at", { ascending: true });
    const [a, b] = await Promise.all([
      sb().from("kuis_soal").select("*").eq("kuis_id", k.id).order("urutan"),
      sq,
    ]);
    setSoal((a.data as Soal[]) || []);
    setSkor((b.data as Skor[]) || []);
  }

  async function buatKuis() {
    if (!judul.trim()) { toast("Isi judul kuis."); return; }
    setSibuk(true);
    if (mulai && sampai && new Date(sampai) <= new Date(mulai)) { setSibuk(false); toast("Jam berakhir harus setelah jam mulai."); return; }
    const { data, error } = await sb().from("kuis").insert({
      judul: judul.trim(), waktu_soal: parseInt(waktu, 10) || 20,
      mulai: mulai ? new Date(mulai).toISOString() : null,
      aktif_sampai: sampai ? new Date(sampai).toISOString() : null,
      hadiah1: h1.trim() || null, hadiah2: h2.trim() || null, hadiah3: h3.trim() || null, aktif: true,
    }).select().single();
    setSibuk(false);
    if (error) { toast("Gagal membuat kuis."); return; }
    setJudul(""); setMulai(""); setSampai(""); setH1(""); setH2(""); setH3("");
    toast("Kuis dibuat. Tambahkan soal.");
    await muat();
    buka(data as Kuis);
  }

  async function tambahSoal() {
    if (!sel) return;
    const op = opsi.map((x) => x.trim()).filter((x) => x !== "");
    if (!q.trim()) { toast("Isi pertanyaan."); return; }
    if (op.length < 2) { toast("Minimal 2 pilihan jawaban."); return; }
    if (jwb >= op.length) { toast("Jawaban benar harus salah satu pilihan terisi."); return; }
    setSibuk(true);
    const { error } = await sb().from("kuis_soal").insert({ kuis_id: sel.id, urutan: soal.length + 1, pertanyaan: q.trim(), opsi: op, jawaban: jwb });
    setSibuk(false);
    if (error) { toast("Gagal menambah soal."); return; }
    setQ(""); setOpsi(["", "", "", ""]); setJwb(0);
    buka(sel); muat();
  }

  async function unggahExcel(file: File) {
    if (!sel) return;
    setSibuk(true);
    try {
      const rows = await bacaSoalKuis(file);
      const mulai = soal.length;
      const baris = rows.map((r, i) => ({ kuis_id: sel.id, urutan: mulai + i + 1, pertanyaan: r.pertanyaan, opsi: r.opsi, jawaban: r.jawaban }));
      const { error } = await sb().from("kuis_soal").insert(baris);
      if (error) throw error;
      toast(`${rows.length} soal ditambahkan.`);
      buka(sel); muat();
    } catch (e) { toast((e as Error).message || "Gagal membaca file."); }
    setSibuk(false);
  }

  async function hapusSoal(id: string) {
    if (!sel) return;
    await sb().from("kuis_soal").delete().eq("id", id);
    buka(sel); muat();
  }

  async function toggleAktif() {
    if (!sel) return;
    await sb().from("kuis").update({ aktif: !sel.aktif }).eq("id", sel.id);
    const k = { ...sel, aktif: !sel.aktif }; setSel(k); muat();
  }

  async function hapusKuis() {
    if (!sel || !confirm(`Hapus kuis "${sel.judul}" beserta soal & skornya?`)) return;
    await sb().from("kuis").delete().eq("id", sel.id);
    setSel(null); muat();
  }

  function template() {
    const ws = XLSX.utils.aoa_to_sheet([
      ["Pertanyaan", "Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D", "Jawaban (A/B/C/D)"],
      ["Kepanjangan PKB?", "Perjanjian Kerja Bersama", "Peraturan Kerja Baru", "Perjanjian Kontrak Buruh", "Program Kerja Bulanan", "A"],
      ["Batas waktu perundingan bipartit?", "15 hari", "30 hari", "45 hari", "60 hari", "B"],
    ]);
    ws["!cols"] = [{ wch: 40 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 16 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Soal");
    XLSX.writeFile(wb, "Template soal kuis.xlsx");
  }

  if (sel) {
    return (
      <>
        <PBand judul="Kuis Lomba" />
        <main className="page" style={{ maxWidth: 640 }}>
          <button className="btn s" onClick={() => setSel(null)}><Ikon n="left" s={16} />Semua kuis</button>
          <section className="card" style={{ marginTop: 12 }}>
            <div className="row-h"><h2>{sel.judul}</h2><span className={"chip " + (sel.aktif ? "ok" : "")}>{sel.aktif ? "AKTIF" : "nonaktif"}</span></div>
            <p className="hint">{sel.waktu_soal}s/soal · {soal.length} soal · {skor.length} peserta</p>
            <p className="hint">🏅 Peringkat: {sel.nilai_mode === "benar" ? "utamakan jumlah benar (kecepatan pemecah seri)" : "benar + kecepatan (poin tertinggi)"}</p>
            <p className="hint">🟢 Mulai: {dtID(sel.mulai)} &nbsp;·&nbsp; 🔴 Berakhir: {dtID(sel.aktif_sampai)}</p>
            <div className="btns"><button className="btn" onClick={toggleAktif}>{sel.aktif ? "Nonaktifkan" : "Aktifkan"}</button><button className="btn x" onClick={hapusKuis}>Hapus kuis</button></div>
          </section>

          <section className="card">
            <h3>Tambah soal</h3>
            <div className="btns"><button className="btn p s" onClick={template}><Ikon n="down" s={15} />Template Excel</button>
              <label className="btn s" style={{ cursor: "pointer" }}><Ikon n="up" s={15} />Unggah Excel<input type="file" accept=".xlsx,.xls" hidden disabled={sibuk} onChange={(e) => { const f = e.target.files?.[0]; if (f) unggahExcel(f); e.currentTarget.value = ""; }} /></label></div>
            <p className="hint" style={{ margin: "8px 0" }}>— atau tambah manual —</p>
            <div className="fld"><label className="f">Pertanyaan</label><textarea className="inp" rows={2} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            {opsi.map((o, i) => (
              <div className="fld" key={i}><label className="f">Pilihan {KEY[i]} {jwb === i && <span style={{ color: "var(--ok)" }}>(benar)</span>}</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input className="inp" value={o} onChange={(e) => setOpsi(opsi.map((x, j) => (j === i ? e.target.value : x)))} style={{ flex: 1 }} />
                  <button type="button" className={"btn s" + (jwb === i ? " p" : "")} onClick={() => setJwb(i)}>{jwb === i ? "✓ benar" : "set benar"}</button>
                </div>
              </div>
            ))}
            <button className="btn p full" onClick={tambahSoal} disabled={sibuk}>Tambah soal</button>
          </section>

          {soal.length > 0 && (
            <section className="card">
              <h3>Daftar soal ({soal.length})</h3>
              {soal.map((s, i) => (
                <div key={s.id} className="small" style={{ borderBottom: "1px solid var(--line)", padding: "8px 0", display: "flex", gap: 8 }}>
                  <b>{i + 1}.</b>
                  <div style={{ flex: 1 }}>{s.pertanyaan}<br /><span className="mut">Jawaban: {KEY[s.jawaban]}) {s.opsi[s.jawaban]}</span></div>
                  <button className="btn s x" onClick={() => hapusSoal(s.id)}>Hapus</button>
                </div>
              ))}
            </section>
          )}

          {skor.length > 0 && (
            <section className="card">
              <h3>Papan peringkat ({skor.length})</h3>
              {skor.map((x, i) => (
                <div key={i} className="row-h small" style={{ borderBottom: "1px solid var(--line)", padding: "7px 0" }}>
                  <span>{i + 1}. {x.nama}</span><b>{x.poin} poin · {x.benar} benar</b>
                </div>
              ))}
            </section>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      <PBand judul="Kuis Lomba" />
      <main className="page" style={{ maxWidth: 640 }}>
        <section className="card">
          <h2>Buat kuis baru</h2>
          <div className="fld"><label className="f">Judul kuis</label><input className="inp" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="cth. Hak Buruh & PKB" /></div>
          <div className="fld"><label className="f">Waktu/soal (detik)</label><input className="inp" inputMode="numeric" value={waktu} onChange={(e) => setWaktu(e.target.value)} /></div>
          <div className="grid2">
            <div className="fld"><label className="f">Mulai (tgl &amp; jam)</label><input className="inp" type="datetime-local" value={mulai} onChange={(e) => setMulai(e.target.value)} /></div>
            <div className="fld"><label className="f">Berakhir (tgl &amp; jam)</label><input className="inp" type="datetime-local" value={sampai} onChange={(e) => setSampai(e.target.value)} /></div>
          </div>
          <p className="hint" style={{ margin: "-4px 0 4px" }}>Kosongkan jadwal bila ingin kuis langsung aktif tanpa batas waktu.</p>
          <div className="fld"><label className="f">Hadiah Juara 1</label><input className="inp" value={h1} onChange={(e) => setH1(e.target.value)} placeholder="cth. Pulsa Rp50.000 + lencana" /></div>
          <div className="fld"><label className="f">Hadiah Juara 2</label><input className="inp" value={h2} onChange={(e) => setH2(e.target.value)} placeholder="cth. Pulsa Rp25.000" /></div>
          <div className="fld"><label className="f">Hadiah Juara 3</label><input className="inp" value={h3} onChange={(e) => setH3(e.target.value)} placeholder="cth. Pulsa Rp15.000" /></div>
          <button className="btn p full" onClick={buatKuis} disabled={sibuk}>Buat & tambah soal</button>
        </section>

        <section className="card">
          <h3>Musik kuis (detak jantung)</h3>
          <p className="hint">Saat anggota mengerjakan soal, terdengar <b>detak jantung</b> yang makin cepat mengikuti hitung mundur tiap soal — otomatis, dan bisa dibisukan anggota. Tekan untuk mencoba suaranya:</p>
          <button className="btn" onClick={cobaSuara}>🔊 Coba suara detak (12 dtk)</button>
        </section>

        <section className="card">
          <h3>Semua kuis</h3>
          {list.length === 0 && <p className="empty">Belum ada kuis.</p>}
          {list.map((k) => (
            <button key={k.id} className="row-h" onClick={() => buka(k)} style={{ width: "100%", textAlign: "left", background: "none", border: 0, borderBottom: "1px solid var(--line)", padding: "11px 0", cursor: "pointer", color: "inherit" }}>
              <div><b>{k.judul}</b><br /><span className="mut small">{k.kuis_soal?.[0]?.count ?? 0} soal · {k.kuis_skor?.[0]?.count ?? 0} peserta</span></div>
              <span className={"chip " + (k.aktif ? "ok" : "")}>{k.aktif ? "aktif" : "off"}</span>
            </button>
          ))}
        </section>
      </main>
    </>
  );
}
