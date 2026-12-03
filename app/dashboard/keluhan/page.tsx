"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { unduhExcel } from "@/lib/excel";
import type { Keluhan } from "@/lib/types";

const STATUS: Keluhan["status"][] = ["baru", "diproses", "selesai"];

export default function HalamanKeluhan() {
  const [daftar, setDaftar] = useState<Keluhan[]>([]);
  const [muat, setMuat] = useState(true);
  const [filter, setFilter] = useState<string>("");
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState<Keluhan | null>(null);
  const [galat, setGalat] = useState("");

  const muatUlang = useCallback(async () => {
    setMuat(true);
    const { data, error } = await createClient()
      .from("keluhan")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) setGalat(error.message);
    else setDaftar(data as Keluhan[]);
    setMuat(false);
  }, []);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  const tampil = useMemo(() => {
    const q = cari.toLowerCase();
    return daftar.filter(
      (k) =>
        (!filter || k.status === filter) &&
        (!q || [k.nama, k.nik, k.bagian, k.kategori, k.isi].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [daftar, filter, cari]);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!buka) return;
    const { error } = await createClient()
      .from("keluhan")
      .update({ status: buka.status, tanggapan: buka.tanggapan?.trim() || null })
      .eq("id", buka.id);
    if (error) {
      setGalat(error.message);
      return;
    }
    setDaftar((d) => d.map((x) => (x.id === buka.id ? buka : x)));
    setBuka(null);
  }

  async function hapus(k: Keluhan) {
    if (!confirm("Hapus keluhan ini permanen?")) return;
    const { error } = await createClient().from("keluhan").delete().eq("id", k.id);
    if (error) setGalat(error.message);
    else {
      setDaftar((d) => d.filter((x) => x.id !== k.id));
      setBuka(null);
    }
  }

  const hitung = (s: string) => daftar.filter((k) => k.status === s).length;

  return (
    <>
      <h1>Keluhan Anggota</h1>
      <p className="redup" style={{ marginTop: 0 }}>
        Hanya pengurus yang bisa membaca halaman ini. Formulir untuk anggota ada di <b>/keluhan</b>.
      </p>
      {galat && <div className="pesan galat">{galat}</div>}

      <div className="alat">
        <button className={`tombol kecil ${filter === "" ? "" : "abu"}`} onClick={() => setFilter("")}>Semua ({daftar.length})</button>
        {STATUS.map((s) => (
          <button key={s} className={`tombol kecil ${filter === s ? "" : "abu"}`} onClick={() => setFilter(s)}>
            {s[0].toUpperCase() + s.slice(1)} ({hitung(s)})
          </button>
        ))}
        <input type="search" placeholder="Cari…" value={cari} onChange={(e) => setCari(e.target.value)} />
        <button
          className="tombol abu kecil"
          onClick={() =>
            unduhExcel(
              `keluhan-sbtp-${new Date().toISOString().slice(0, 10)}.xlsx`,
              tampil.map((k) => ({
                Tanggal: new Date(k.created_at).toLocaleString("id-ID"),
                Nama: k.anonim ? "(Anonim)" : k.nama, NIK: k.nik, Bagian: k.bagian, "No HP": k.no_hp,
                Kategori: k.kategori, Isi: k.isi, Status: k.status, Tanggapan: k.tanggapan,
              }))
            )
          }
        >
          ⬇ Unduh Excel
        </button>
      </div>

      <div className="tabel-bungkus">
        <table>
          <thead>
            <tr><th>Tanggal</th><th>Pengirim</th><th>Bagian</th><th>Kategori</th><th>Isi</th><th>Status</th></tr>
          </thead>
          <tbody>
            {muat && <tr><td colSpan={6} className="tengah redup">Memuat…</td></tr>}
            {!muat && tampil.length === 0 && <tr><td colSpan={6} className="tengah redup">Belum ada keluhan.</td></tr>}
            {tampil.map((k) => (
              <tr key={k.id} onClick={() => setBuka({ ...k })} style={{ cursor: "pointer" }}>
                <td>{new Date(k.created_at).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</td>
                <td>{k.anonim ? <i className="redup">Anonim</i> : k.nama || "-"}</td>
                <td>{k.bagian || "-"}</td>
                <td>{k.kategori}</td>
                <td style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis" }}>{k.isi}</td>
                <td><span className={`lencana ${k.status}`}>{k.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {buka && (
        <div className="modal-latar" onClick={() => setBuka(null)}>
          <form className="kartu modal" onClick={(e) => e.stopPropagation()} onSubmit={simpan}>
            <h2>{buka.kategori}</h2>
            <p className="redup" style={{ marginTop: 0, fontSize: ".85rem" }}>
              {new Date(buka.created_at).toLocaleString("id-ID")} ·{" "}
              {buka.anonim ? "Anonim" : [buka.nama, buka.nik && `NIK ${buka.nik}`, buka.no_hp].filter(Boolean).join(" · ") || "Tanpa identitas"}
              {buka.bagian && ` · ${buka.bagian}`}
            </p>
            <div className="kartu" style={{ background: "var(--bg)", whiteSpace: "pre-wrap", marginBottom: "1rem" }}>{buka.isi}</div>
            <div className="medan">
              <label>Status</label>
              <select value={buka.status} onChange={(e) => setBuka({ ...buka, status: e.target.value as Keluhan["status"] })}>
                {STATUS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="medan">
              <label>Tanggapan / tindak lanjut pengurus (catatan internal)</label>
              <textarea value={buka.tanggapan ?? ""} onChange={(e) => setBuka({ ...buka, tanggapan: e.target.value })} />
            </div>
            <div style={{ display: "flex", gap: ".5rem", justifyContent: "space-between" }}>
              <button type="button" className="tombol bahaya" onClick={() => hapus(buka)}>Hapus</button>
              <span style={{ display: "flex", gap: ".5rem" }}>
                {buka.no_hp && !buka.anonim && (
                  <a className="tombol abu" target="_blank" rel="noreferrer"
                    href={`https://wa.me/${buka.no_hp.replace(/\D/g, "").replace(/^0/, "62")}`}>
                    WA
                  </a>
                )}
                <button type="button" className="tombol abu" onClick={() => setBuka(null)}>Tutup</button>
                <button className="tombol">Simpan</button>
              </span>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
