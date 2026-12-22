"use client";

import { useEffect, useState } from "react";
import { UU_BY_ID, type Pasal } from "@/lib/hukum";

async function kirim(body: object) {
  const response = await fetch("/api/hukum-gemini", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(27000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Layanan belum tersedia.");
  return data;
}

function pesan(e: unknown) {
  return e instanceof Error && e.name === "Error" ? e.message : "Koneksi AI terganggu.";
}

export function Penjelasan({ pasal }: { pasal: Pasal[] }) {
  const [tujuan, pilih] = useState(0);
  const [sibuk, tunggu] = useState(false);
  const [jawaban, isi] = useState("");
  const [error, gagal] = useState("");
  const [sumber, pilihSumber] = useState(0);
  const ids = pasal.map(p => p.uu + ":" + p.no);
  async function tanya() {
    tunggu(true);
    gagal("");
    isi("");
    try {
      const data = await kirim({ aksi: "jelaskan", ids: [ids[sumber]], tujuan });
      isi(data.teks.replace(/\bGemini\b/gi, "AI"));
    } catch (e) {
      gagal(pesan(e).replace(/gemini/gi, "AI"));
    } finally { tunggu(false); }
  }
  return <section className="card" style={{display:"grid",gap:12,marginBlock:14}}>
    <h2>Penjelasan AI</h2>
    <small>Khusus anggota dan pengurus yang sudah masuk. Saat Anda menekan tombol, hanya kutipan pasal yang dipilih dan jenis penjelasan yang dikirim ke Google. Teks pencarian tetap di perangkat.</small>
    {!ids.length ? <p>Cari topik atau nomor pasal untuk memilih sumber.</p> : <>
      <div>{pasal.map((p,i) => <div key={ids[i]}>
        <label><input type="radio" name="sumber-gemini" disabled={sibuk} checked={sumber===i} onChange={()=>{pilihSumber(i);isi("");gagal("")}}/> {UU_BY_ID[p.uu].singkat} · Pasal {p.no}</label>
        <details>
        <summary style={{cursor:"pointer",paddingBlock:6}}>Baca kutipan</summary>
        <p style={{whiteSpace:"pre-wrap"}}>{p.teks.slice(0,3500)}{p.teks.length>3500 && "…"}</p>
        <a href={UU_BY_ID[p.uu].resmi} target="_blank" rel="noreferrer">Periksa sumber resmi ↗</a>
      </details></div>)}</div>
      <select aria-label="Jenis penjelasan" value={tujuan} disabled={sibuk}
        onChange={e=>{pilih(Number(e.target.value));isi("");gagal("")}}>
        <option value={0}>Apa inti aturannya?</option>
        <option value={1}>Apa syarat dan batas waktunya?</option>
        <option value={2}>Apa langkah berikutnya?</option>
      </select>
      <button type="button" className="btn" disabled={sibuk} onClick={tanya}>
        {sibuk ? "Menyiapkan penjelasan…" : "Jelaskan dengan AI"}
      </button>
      <div role="status">
        {error && <p>{error} Pencarian biasa tetap tersedia di bawah.</p>}
        {jawaban && <><p style={{whiteSpace:"pre-wrap"}}>{jawaban}</p>
          <small>AI dan hasil pemindaian bisa keliru. Periksa dokumen resmi dan konsultasikan kasus pribadi dengan pengurus.</small></>}
      </div>
    </>}
  </section>;
}

export function PengaturanGemini() {
  const [aktif, ubah] = useState(false);
  const [batas, atur] = useState("5");
  const [info, setInfo] = useState("");
  const [status, lapor] = useState("");
  const [sibuk, tunggu] = useState(true);
  async function jalankan(aksi: "baca" | "simpan" | "uji") {
    tunggu(true);
    lapor("");
    try {
      const data = await kirim({ aksi, aktif, batas: Number(batas) });
      if (aksi === "uji") lapor(data.teks);
      else {
        ubah(data.aktif);
        atur(String(data.batas));
        setInfo(data.model + (data.tersedia ? " · Kunci tersedia" : " · Kunci belum tersedia"));
        if (aksi === "simpan") lapor("Pengaturan tersimpan.");
      }
    } catch (e) { lapor(pesan(e)); }
    finally { tunggu(false); }
  }
  useEffect(()=>{void jalankan("baca")},[]);
  return <section className="card" style={{display:"grid",gap:12,marginBottom:20}}>
    <h2>Gemini untuk anggota</h2>
    <small>{info}</small>
    <label><input type="checkbox" checked={aktif} disabled={sibuk || !info}
      onChange={e=>ubah(e.target.checked)}/> Izinkan penjelasan AI</label>
    <label>Batas permintaan per akun per hari (WIB){" "}
      <input type="number" min={1} max={30} value={batas} disabled={sibuk || !info}
        onChange={e=>atur(e.target.value)}/></label>
    <small>Uji koneksi tetap bisa dilakukan saat AI mati. Setiap percobaan ke Gemini memakai satu jatah, termasuk uji dan permintaan yang gagal. Pastikan proyek Google memakai paket gratis sebelum menguji.</small>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
      <button className="btn" disabled={sibuk} onClick={()=>jalankan(info?"simpan":"baca")}>{info?"Simpan":"Muat ulang"}</button>
      <button className="btn" disabled={sibuk || !info} onClick={()=>jalankan("uji")}>Uji koneksi</button>
    </div>
    <div role="status">{sibuk?"Memproses…":status}</div>
  </section>;
}
