"use client";
import { KolomCari } from "@/components/KolomCari";
import { KelolaKategori } from "@/components/CatatanInternal";

import { useEffect, useRef, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import EditorProfil from "@/components/EditorProfil";
import PembaruanDb, { useStatusDb } from "@/components/PembaruanDb";
import GrupPengurus from "@/components/GrupPengurus";
import { Ikon, toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { ambilPengaturan, simpanPengaturan, useOrg } from "@/lib/data";
import { buatCadangan, pulihkan, ringkasCadangan } from "@/lib/cadangan";
import { resizeImage, today, unduh } from "@/lib/fmt";
import type { Org } from "@/lib/types";

import { menu, Monitoring, type Panel, Ringkasan, Simbol } from "./Menu";
import s from "./pengaturan.module.css";

const FIELDS: [keyof Org, string, string?][] = [
  ["nama", "Nama organisasi"],
  ["bukti", "No. bukti pencatatan"],
  ["alamat", "Alamat (tampil di kop)"],
  ["kota", "Kota (untuk tanggal surat)"],
  ["kode", "Kode surat", "ex/SBTP – FSBI/MDN"],
  ["noAwal", "No. surat terakhir terpakai", "cth. 66"],
  ["wa", "Telp/WA"],
  ["email", "Email"],
  ["pt", "Nama perusahaan"],
  ["ketua", "Ketua"],
  ["sekr", "Sekretaris"],
  ["bend", "Bendahara"],
];

export default function HalPengaturan() {
  const db = useStatusDb();
  const [cari, setCari] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [dikunjungi, setDikunjungi] = useState<Panel[]>([]);
  const berkas = useRef<HTMLInputElement>(null);
  const pencarian = useRef<HTMLInputElement>(null);
  const asal = useRef<HTMLAnchorElement | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  const menuAktif = menu.find((m) => m.id === panel);
  const kata = cari.trim().toLowerCase().split(/\s+/);
  const cocok = (teks: string) => kata.every((k) => teks.toLowerCase().includes(k));
  const hasil = menu.filter((m) => cocok([m.judul, m.sub, m.cari].join(" ")));
  const tampilCadangan = cocok("cadangan pindah data unduh backup pulihkan restore file json excel");

  // Tautan beranda dan tombol kembali perangkat tetap bisa membuka panel yang sesuai.
  useEffect(() => {
    function arahkan() {
      const id = menu.find((m) => m.id === location.hash.slice(1))?.id ?? null;
      setPanel(id);
      if (id) setDikunjungi((lama) => (lama.includes(id) ? lama : [...lama, id]));
    }
    arahkan();
    window.addEventListener("hashchange", arahkan);
    return () => window.removeEventListener("hashchange", arahkan);
  }, []);

  useEffect(() => {
    if (panel) judul.current?.focus({ preventScroll: true });
    if (!panel && asal.current) {
      asal.current.focus();
      asal.current = null;
    } else window.scrollTo(0, 0);
  }, [panel]);

  const { org, setOrg, reload } = useOrg();
  const [pengurus, setPengurus] = useState<{ user_id: string; nama: string | null }[]>([]);
  const [simpanOrg, setSimpanOrg] = useState(false);
  const [menambah, setMenambah] = useState(false);
  const [sibuk, setSibuk] = useState("");
  const [peng, setPeng] = useState<{ teks: string; aktif: boolean }>({ teks: "", aktif: false });

  useEffect(() => {
    sb()
      .from("pengguna")
      .select("user_id,nama")
      .eq("peran", "pengurus")
      .then(({ data }) => setPengurus(data || []));
    ambilPengaturan("pengumuman", { teks: "", aktif: false })
      .then(setPeng)
      .catch(() => {});
  }, []);

  async function simpanPeng() {
    try {
      await simpanPengaturan("pengumuman", { teks: peng.teks.trim(), aktif: peng.aktif });
      toast(peng.aktif && peng.teks.trim() ? "Pengumuman disimpan & aktif." : "Pengumuman disimpan.");
    } catch (x) {
      toast((x as Error).message);
    }
  }

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (simpanOrg) return;
    setSimpanOrg(true);
    const f = new FormData(e.currentTarget);
    const v: Org = { ...org };
    FIELDS.forEach(([k]) => ((v as Record<string, string>)[k] = String(f.get(k) || "").trim()));
    try {
      await simpanPengaturan("org", v);
      setOrg(v);
      toast("Pengaturan disimpan.");
    } catch (x) {
      toast((x as Error).message);
    } finally {
      setSimpanOrg(false);
    }
  }
  async function ttd(file?: File) {
    if (!file || simpanOrg) return;
    setSimpanOrg(true);
    try {
      const data = await resizeImage(file, 360, 0, "image/png");
      const v = { ...org, ttd: data };
      await simpanPengaturan("org", v);
      setOrg(v);
      toast("Tanda tangan disimpan.");
    } catch (e) {
      toast("Gagal menyimpan tanda tangan. " + (e as Error).message);
    } finally {
      setSimpanOrg(false);
    }
  }
  async function cadangan() {
    setSibuk("Menyiapkan cadangan…");
    try {
      unduh("cadangan-sbtp-fsbi-" + today() + ".json", JSON.stringify(await buatCadangan()), "application/json");
    } catch (x) {
      toast((x as Error).message);
    }
    setSibuk("");
  }
  async function restore(file?: File) {
    if (!file) return;
    let d: Record<string, unknown>;
    try {
      d = JSON.parse(await file.text());
      if (!d || typeof d !== "object" || (d.versi !== 3 && !d.set)) throw new Error();
    } catch {
      toast("File cadangan tidak valid.");
      return;
    }
    if (
      !confirm(
        `Pulihkan cadangan berisi ${ringkasCadangan(d)}?\nPengaturan akan diganti. Keluhan, surat, dan bacaan akan ditambahkan.`,
      )
    )
      return;
    setSibuk("Memulihkan…");
    try {
      await pulihkan(d);
      await reload();
      toast("Cadangan dipulihkan.");
    } catch (x) {
      toast("Gagal: " + (x as Error).message);
    }
    setSibuk("");
  }
  async function tambahPengurus(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    if (menambah) return;
    setMenambah(true);
    try {
      const r = await fetch("/api/pengurus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(f)),
      });
      const d = await r.json();
      if (!r.ok) {
        toast("Gagal: " + d.error);
        return;
      }
      form.reset();
      toast("Akun pengurus dibuat.");
      const { data } = await sb().from("pengguna").select("user_id,nama").eq("peran", "pengurus");
      setPengurus(data || []);
    } catch {
      toast("Gagal menghubungi server. Periksa daftar pengurus sebelum mencoba lagi.");
    } finally {
      setMenambah(false);
    }
  }

  return (
    <div className={s.root}>
      <PBand judul="SBTP-FSBI" sub="Pengurus Madiun" />
      <main className="page">
        <div hidden={!!panel}>
          <div className={s.kepala}>
            <h1>Pengaturan</h1>
            <div className={s.cari}>
              <KolomCari label="Cari pengaturan"><input enterKeyHint="search"
                ref={pencarian}
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setCari("");
                }}
                placeholder="Cari pengaturan…"
                aria-label="Cari pengaturan"
              />
              {cari && (
                <button
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setCari("");
                    pencarian.current?.focus();
                  }}
                >
                  <Ikon n="x" s={17} />
                </button>
              )}</KolomCari>
            </div>
          </div>
          {!cari.trim() && <Ringkasan {...db} />}
          <nav className={s.grid} aria-label="Menu pengaturan">
            {hasil.map((m) => (
              <a
                key={m.id}
                className={s.item}
                onClick={(e) => {
                  asal.current = e.currentTarget;
                }}
                href={"#" + m.id}
              >
                <span className={s.ikon} data-warna={m.warna}>
                  <Simbol nama={m.id} />
                </span>
                <span className={s.info}>
                  <strong>{m.judul}</strong>
                  <span>{m.sub}</span>
                </span>
                <Ikon n="right" s={18} />
              </a>
            ))}
          </nav>
          {!hasil.length && !tampilCadangan && (
            <div className={s.kosong} role="status">
              <Ikon n="search" s={26} />
              <strong>Pengaturan tidak ditemukan</strong>
              <button
                className="btn"
                onClick={() => {
                  setCari("");
                  pencarian.current?.focus();
                }}
              >
                Tampilkan semua
              </button>
            </div>
          )}
          <section className={s.cadangan} hidden={!tampilCadangan}>
            <span className={s.ikon} data-warna="merah">
              <Simbol nama="cadangan" />
            </span>
            <div className={s.info}>
              <h2>Cadangan &amp; pindah data</h2>
              <span>Data karyawan perlu diunggah ulang dari Excel.</span>
            </div>
            <div className={s.aksi}>
              <button className="btn p" disabled={!!sibuk} onClick={cadangan}>
                <Ikon n="down" s={17} />
                Unduh cadangan
              </button>
              <button className="btn" disabled={!!sibuk} onClick={() => berkas.current?.click()}>
                <Ikon n="up" s={17} />
                Pulihkan dari file
              </button>
              <input
                ref={berkas}
                type="file"
                accept=".json"
                hidden
                onChange={(e) => {
                  void restore(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {sibuk && (
              <div role="status" className={s.proses}>
                <span className="spin" />
                {sibuk}
              </div>
            )}
            <details className={s.catatan}>
              <summary>Informasi cadangan</summary>
              Unduh file JSON secara berkala dan simpan di tempat aman. File cadangan dari dashboard lama juga bisa
              dipulihkan.
            </details>
          </section>
        </div>
        <div className={s.detail} hidden={!panel}>
          <a className={s.kembali} href="#menu">
            <Ikon n="left" s={17} />
            Pengaturan
          </a>
          <h1 ref={judul} tabIndex={-1} className={s.judul}>
            {menuAktif && (
              <span className={s.ikon} data-warna={menuAktif.warna}>
                <Simbol nama={menuAktif.id} />
              </span>
            )}
            {menuAktif?.judul}
          </h1>
          {/* Pertahankan isian saat berpindah panel, termasuk penyimpanan otomatis profil. */}
          <div hidden={panel !== "organisasi"}>
            <form className="card form" onSubmit={simpan} key={JSON.stringify(FIELDS.map(([k]) => org[k]))}>
              <h2>Data organisasi dan penandatangan</h2>
              <div className="two">
                {FIELDS.map(([k, l, ph]) => (
                  <div className="fld" key={k}>
                    <label className="f" htmlFor={k}>
                      {l}
                    </label>
                    <input id={k} name={k} defaultValue={org[k]} placeholder={ph} />
                  </div>
                ))}
              </div>
              <div className="fld">
                <label className="f" htmlFor="ttd">
                  Tanda tangan ketua untuk KTA (PNG)
                </label>
                <div className={s.ttd}>
                  {org.ttd && (
                    <img
                      src={org.ttd}
                      alt="Tanda tangan"
                      style={{ height: 44, maxWidth: 140, objectFit: "contain", background: "#fff", borderRadius: 6 }}
                    />
                  )}
                  <input
                    id="ttd"
                    disabled={simpanOrg}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      void ttd(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>
              <button className="btn p" disabled={simpanOrg}>
                {simpanOrg ? "Menyimpan…" : "Simpan pengaturan"}
              </button>
            </form>
          </div>
          <div hidden={panel !== "akun"}>
            <section className="card">
              <h2>Daftar pengurus</h2>
              <form className="form" onSubmit={tambahPengurus} autoComplete="off">
                <ul className={s.daftar}>
                  {pengurus.map((p) => (
                    <li key={p.user_id}>{p.nama || "(tanpa nama)"}</li>
                  ))}
                </ul>
                <h3>Akun baru</h3>
                <div className="two">
                  <div className="fld">
                    <label className="f" htmlFor="pn">
                      Nama
                    </label>
                    <input id="pn" name="nama" />
                  </div>
                  <div className="fld">
                    <label className="f" htmlFor="pe">
                      Email
                    </label>
                    <input id="pe" name="email" type="email" required />
                  </div>
                </div>
                <div className="fld">
                  <label className="f" htmlFor="pp">
                    Kata sandi awal (min. 8 karakter)
                  </label>
                  <input id="pp" name="password" type="password" required minLength={8} autoComplete="new-password" />
                </div>
                <button className="btn p" disabled={menambah}>
                  {menambah ? "Menambahkan…" : "Tambah pengurus"}
                </button>
              </form>
            </section>
          </div>
          <div hidden={panel !== "pengumuman"}>
            <section className="card">
              <h2>Pengumuman di beranda</h2>
              <div className="form">
                <p className="lead">
                  Tulisan ini <b>berjalan di beranda</b> (terlihat semua orang, termasuk tamu). Saat aktif, menggantikan
                  notifikasi kuis. Kosongkan atau nonaktifkan untuk kembali ke notifikasi kuis otomatis.
                </p>
                <div className="fld">
                  <label className="f" htmlFor="pengteks">
                    Teks pengumuman ({(peng.teks || "").length}/200)
                  </label>
                  <textarea
                    id="pengteks"
                    value={peng.teks}
                    maxLength={200}
                    onChange={(e) => setPeng({ ...peng, teks: e.target.value })}
                    placeholder="cth. Iuran bulan Desember ditutup 25 Des — segera setorkan!"
                  />
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={peng.aktif}
                    onChange={(e) => setPeng({ ...peng, aktif: e.target.checked })}
                    style={{ width: 18, height: 18 }}
                  />{" "}
                  Aktifkan tulisan berjalan
                </label>
                <button className="btn p" onClick={simpanPeng}>
                  Simpan pengumuman
                </button>
              </div>
            </section>
          </div>
          <div hidden={panel !== "database"}>
            <PembaruanDb {...db} />
          </div>
          <div hidden={panel !== "kategori-internal"}>
            <KelolaKategori aktif={panel === "kategori-internal"} />
          </div>
          <div hidden={panel !== "grup"}>{dikunjungi.includes("grup") && <GrupPengurus />}</div>
          <div hidden={panel !== "profil"}>{dikunjungi.includes("profil") && <EditorProfil />}</div>
          {panel === "monitoring" && <Monitoring />}
        </div>
      </main>
    </div>
  );
}
