"use client";
import { KelolaKategori } from "@/components/CatatanInternal";

import { useEffect, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import EditorProfil from "@/components/EditorProfil";
import PembaruanDb from "@/components/PembaruanDb";
import GrupPengurus from "@/components/GrupPengurus";
import { toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { ambilPengaturan, simpanPengaturan, useOrg } from "@/lib/data";
import { buatCadangan, pulihkan, ringkasCadangan } from "@/lib/cadangan";
import { resizeImage, today, unduh } from "@/lib/fmt";
import type { Org } from "@/lib/types";

const FIELDS: [keyof Org, string, string?][] = [
  ["nama", "Nama organisasi"], ["bukti", "No. bukti pencatatan"], ["alamat", "Alamat (tampil di kop)"], ["kota", "Kota (untuk tanggal surat)"],
  ["kode", "Kode surat", "ex/SBTP – FSBI/MDN"], ["noAwal", "No. surat terakhir terpakai", "cth. 66"], ["wa", "Telp/WA"], ["email", "Email"], ["pt", "Nama perusahaan"],
  ["ketua", "Ketua"], ["sekr", "Sekretaris"], ["bend", "Bendahara"],
];

export default function HalPengaturan() {
  const { org, setOrg, reload } = useOrg();
  const [pengurus, setPengurus] = useState<{ user_id: string; nama: string | null }[]>([]);
  const [sibuk, setSibuk] = useState("");
  const [peng, setPeng] = useState<{ teks: string; aktif: boolean }>({ teks: "", aktif: false });

  useEffect(() => {
    sb().from("pengguna").select("user_id,nama").eq("peran", "pengurus").then(({ data }) => setPengurus(data || []));
    ambilPengaturan("pengumuman", { teks: "", aktif: false }).then(setPeng).catch(() => {});
  }, []);

  async function simpanPeng() {
    try { await simpanPengaturan("pengumuman", { teks: peng.teks.trim(), aktif: peng.aktif }); toast(peng.aktif && peng.teks.trim() ? "Pengumuman disimpan & aktif." : "Pengumuman disimpan."); } catch (x) { toast((x as Error).message); }
  }

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v: Org = { ...org };
    FIELDS.forEach(([k]) => ((v as Record<string, string>)[k] = String(f.get(k) || "").trim()));
    try { await simpanPengaturan("org", v); setOrg(v); toast("Pengaturan disimpan."); } catch (x) { toast((x as Error).message); }
  }
  async function ttd(file?: File) {
    if (!file) return;
    const data = await resizeImage(file, 360, 0, "image/png");
    const v = { ...org, ttd: data };
    await simpanPengaturan("org", v);
    setOrg(v);
    toast("Tanda tangan disimpan.");
  }
  async function cadangan() {
    setSibuk("Menyiapkan cadangan…");
    try { unduh("cadangan-sbtp-fsbi-" + today() + ".json", JSON.stringify(await buatCadangan()), "application/json"); } catch (x) { toast((x as Error).message); }
    setSibuk("");
  }
  async function restore(file?: File) {
    if (!file) return;
    let d: Record<string, unknown>;
    try { d = JSON.parse(await file.text()); } catch { toast("File cadangan tidak valid."); return; }
    if (!confirm(`Pulihkan cadangan berisi ${ringkasCadangan(d)}?\nPengaturan diganti; keluhan, surat, dan bacaan ditambahkan.`)) return;
    setSibuk("Memulihkan…");
    try { await pulihkan(d); await reload(); toast("Cadangan dipulihkan."); } catch (x) { toast("Gagal: " + (x as Error).message); }
    setSibuk("");
  }
  async function tambahPengurus(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const r = await fetch("/api/pengurus", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(f)) });
    const d = await r.json();
    if (!r.ok) { toast("Gagal: " + d.error); return; }
    form.reset();
    toast("Akun pengurus dibuat.");
    const { data } = await sb().from("pengguna").select("user_id,nama").eq("peran", "pengurus");
    setPengurus(data || []);
  }

  return (
    <>
      <PBand judul="Pengaturan" sub="Kop surat, KTA, laporan" />
      <main className="page">
        <div className="cols">
          <form className="card form" onSubmit={simpan} key={JSON.stringify(org)}>
            <h2>Organisasi &amp; pengurus</h2>
            <div className="two">
              {FIELDS.map(([k, l, ph]) => (
                <div className="fld" key={k}><label className="f" htmlFor={k}>{l}</label><input id={k} name={k} defaultValue={org[k]} placeholder={ph} /></div>
              ))}
            </div>
            <div className="fld">
              <label className="f" htmlFor="ttd">Tanda tangan ketua untuk KTA (PNG)</label>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {org.ttd && <img src={org.ttd} alt="Tanda tangan" style={{ height: 44, maxWidth: 140, objectFit: "contain", background: "#fff", borderRadius: 6 }} />}
                <input id="ttd" type="file" accept="image/*" onChange={(e) => ttd(e.target.files?.[0])} />
              </div>
            </div>
            <button className="btn p">Simpan pengaturan</button>
          </form>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <section className="card">
              <h2>Cadangan &amp; pindah data</h2>
              <p className="lead">Data tersimpan online. Tetap unduh cadangan sesekali. File cadangan dari dashboard lama juga bisa dipulihkan di sini.</p>
              {sibuk && <div className="todo small">{sibuk}</div>}
              <div className="btns">
                <button className="btn" onClick={cadangan}>Unduh cadangan (.json)</button>
                <label className="btn" style={{ cursor: "pointer" }}>Pulihkan dari file<input type="file" accept=".json" hidden onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
              </div>
              <p className="hint">Data karyawan tidak ikut di cadangan: unggah ulang file Excel di menu Karyawan.</p>
            </section>

            <details className="card lipat">
              <summary><h2>Akun pengurus</h2></summary>
              <form className="form lipat-isi" onSubmit={tambahPengurus} autoComplete="off">
              <ul style={{ margin: 0, paddingLeft: 20 }} className="small">{pengurus.map((p) => <li key={p.user_id}>{p.nama || "(tanpa nama)"}</li>)}</ul>
              <div className="two">
                <div className="fld"><label className="f" htmlFor="pn">Nama</label><input id="pn" name="nama" /></div>
                <div className="fld"><label className="f" htmlFor="pe">Email</label><input id="pe" name="email" type="email" required /></div>
              </div>
              <div className="fld"><label className="f" htmlFor="pp">Kata sandi awal (min. 8 karakter)</label><input id="pp" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
              <button className="btn">Tambah pengurus</button>
              </form>
            </details>
          </div>
        </div>
        <div id="database"><PembaruanDb /></div>
        <KelolaKategori />
        <details className="card lipat">
          <summary><h2>Pengumuman berjalan</h2></summary>
          <div className="form lipat-isi">
            <p className="lead">Tulisan ini <b>berjalan di beranda</b> (terlihat semua orang, termasuk tamu). Saat aktif, menggantikan notifikasi kuis. Kosongkan atau nonaktifkan untuk kembali ke notifikasi kuis otomatis.</p>
            <div className="fld"><label className="f" htmlFor="pengteks">Teks pengumuman</label><input id="pengteks" value={peng.teks} maxLength={200} onChange={(e) => setPeng({ ...peng, teks: e.target.value })} placeholder="cth. Iuran bulan Desember ditutup 25 Des — segera setorkan!" /></div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 700 }}><input type="checkbox" checked={peng.aktif} onChange={(e) => setPeng({ ...peng, aktif: e.target.checked })} style={{ width: 18, height: 18 }} /> Aktifkan tulisan berjalan</label>
            <button className="btn p" onClick={simpanPeng}>Simpan pengumuman</button>
          </div>
        </details>
        <GrupPengurus />
        <EditorProfil />
      </main>
    </>
  );
}
