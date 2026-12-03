"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { unduhExcel } from "@/lib/excel";
import { tgl, type Karyawan, type Kta } from "@/lib/types";

type FormKta = Omit<Kta, "id"> & { id?: string };

function nomorBerikut(daftar: Kta[]) {
  const th = new Date().getFullYear();
  const pola = new RegExp(`^SBTP/${th}/(\\d+)$`);
  const maks = daftar.reduce((m, k) => {
    const x = k.nomor_kta.match(pola);
    return x ? Math.max(m, Number(x[1])) : m;
  }, 0);
  return `SBTP/${th}/${String(maks + 1).padStart(4, "0")}`;
}

export default function HalamanKta() {
  const [daftar, setDaftar] = useState<Kta[]>([]);
  const [anggota, setAnggota] = useState<Karyawan[]>([]);
  const [muat, setMuat] = useState(true);
  const [cari, setCari] = useState("");
  const [form, setForm] = useState<FormKta | null>(null);
  const [cetak, setCetak] = useState<Kta | null>(null);
  const [galat, setGalat] = useState("");

  const muatUlang = useCallback(async () => {
    setMuat(true);
    const sb = createClient();
    const [a, b] = await Promise.all([
      sb.from("kta").select("*").order("nomor_kta").limit(5000),
      sb.from("karyawan").select("id,nik,nama,bagian").eq("anggota", true).order("nama").limit(5000),
    ]);
    if (a.error || b.error) setGalat((a.error || b.error)!.message);
    setDaftar((a.data as Kta[]) || []);
    setAnggota((b.data as Karyawan[]) || []);
    setMuat(false);
  }, []);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  const tampil = useMemo(() => {
    const q = cari.toLowerCase();
    return daftar.filter((k) => !q || [k.nomor_kta, k.nama, k.nik, k.bagian].some((v) => v?.toLowerCase().includes(q)));
  }, [daftar, cari]);

  const sudahPunya = useMemo(() => new Set(daftar.map((k) => k.karyawan_id).filter(Boolean)), [daftar]);

  function baru() {
    const th = new Date();
    const sampai = new Date(th.getFullYear() + 3, th.getMonth(), th.getDate());
    setForm({
      nomor_kta: nomorBerikut(daftar), karyawan_id: null, nama: "", nik: "", bagian: "",
      tanggal_terbit: th.toISOString().slice(0, 10), berlaku_sampai: sampai.toISOString().slice(0, 10), status: "aktif",
    });
  }

  function pilihKaryawan(id: string) {
    const k = anggota.find((x) => x.id === id);
    if (!form) return;
    setForm(k ? { ...form, karyawan_id: k.id, nama: k.nama, nik: k.nik, bagian: k.bagian } : { ...form, karyawan_id: null });
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const { id, ...isi } = form;
    const bersih = { ...isi, nik: isi.nik || null, bagian: isi.bagian || null, berlaku_sampai: isi.berlaku_sampai || null };
    const sb = createClient();
    const { error } = id ? await sb.from("kta").update(bersih).eq("id", id) : await sb.from("kta").insert(bersih);
    if (error) {
      setGalat(error.message.includes("duplicate") ? "Nomor KTA sudah dipakai." : error.message);
      return;
    }
    setForm(null);
    setGalat("");
    muatUlang();
  }

  async function hapus(k: Kta) {
    if (!confirm(`Hapus KTA ${k.nomor_kta} (${k.nama})?`)) return;
    const { error } = await createClient().from("kta").delete().eq("id", k.id);
    if (error) setGalat(error.message);
    else muatUlang();
  }

  const ubah = (kolom: keyof FormKta, nilai: unknown) => setForm((f) => (f ? { ...f, [kolom]: nilai } : f));

  return (
    <>
      <h1>Kartu Tanda Anggota (KTA)</h1>
      <p className="redup" style={{ marginTop: 0 }}>
        {daftar.filter((k) => k.status === "aktif").length} KTA aktif · {anggota.length} anggota tercatat
        {anggota.length > 0 && ` · ${anggota.filter((a) => !sudahPunya.has(a.id)).length} anggota belum punya KTA`}
      </p>
      {galat && <div className="pesan galat">{galat}</div>}

      <div className="alat">
        <input type="search" placeholder="Cari nomor / nama / NIK…" value={cari} onChange={(e) => setCari(e.target.value)} />
        <button className="tombol" onClick={baru}>+ Buat KTA</button>
        <button
          className="tombol abu"
          onClick={() =>
            unduhExcel(
              `kta-sbtp-${new Date().toISOString().slice(0, 10)}.xlsx`,
              tampil.map((k) => ({
                "No KTA": k.nomor_kta, Nama: k.nama, NIK: k.nik, Bagian: k.bagian,
                Terbit: k.tanggal_terbit, "Berlaku s/d": k.berlaku_sampai, Status: k.status,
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
            <tr><th>No. KTA</th><th>Nama</th><th>NIK</th><th>Bagian</th><th>Terbit</th><th>Berlaku s/d</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {muat && <tr><td colSpan={8} className="tengah redup">Memuat…</td></tr>}
            {!muat && tampil.length === 0 && <tr><td colSpan={8} className="tengah redup">Belum ada KTA.</td></tr>}
            {tampil.map((k) => (
              <tr key={k.id}>
                <td style={{ fontFamily: "monospace" }}>{k.nomor_kta}</td>
                <td><b>{k.nama}</b></td>
                <td>{k.nik || "-"}</td>
                <td>{k.bagian || "-"}</td>
                <td>{tgl(k.tanggal_terbit)}</td>
                <td>{tgl(k.berlaku_sampai)}</td>
                <td><span className={`lencana ${k.status}`}>{k.status}</span></td>
                <td>
                  <button className="tombol abu kecil" onClick={() => setCetak(k)}>Cetak</button>{" "}
                  <button className="tombol abu kecil" onClick={() => setForm({ ...k })}>Ubah</button>{" "}
                  <button className="tombol bahaya kecil" onClick={() => hapus(k)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-latar" onClick={() => setForm(null)}>
          <form className="kartu modal" onClick={(e) => e.stopPropagation()} onSubmit={simpan}>
            <h2>{form.id ? "Ubah KTA" : "Buat KTA"}</h2>
            {!form.id && (
              <div className="medan">
                <label>Ambil dari data anggota (opsional)</label>
                <select value={form.karyawan_id ?? ""} onChange={(e) => pilihKaryawan(e.target.value)}>
                  <option value="">— isi manual —</option>
                  {anggota.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nama} {a.nik ? `(${a.nik})` : ""} {sudahPunya.has(a.id) ? "• sudah punya KTA" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="baris-form">
              <div className="medan"><label>Nomor KTA *</label><input required value={form.nomor_kta} onChange={(e) => ubah("nomor_kta", e.target.value)} /></div>
              <div className="medan"><label>Nama *</label><input required value={form.nama} onChange={(e) => ubah("nama", e.target.value)} /></div>
              <div className="medan"><label>NIK</label><input value={form.nik ?? ""} onChange={(e) => ubah("nik", e.target.value)} /></div>
              <div className="medan"><label>Bagian</label><input value={form.bagian ?? ""} onChange={(e) => ubah("bagian", e.target.value)} /></div>
              <div className="medan"><label>Tanggal terbit</label><input type="date" required value={form.tanggal_terbit} onChange={(e) => ubah("tanggal_terbit", e.target.value)} /></div>
              <div className="medan"><label>Berlaku sampai</label><input type="date" value={form.berlaku_sampai ?? ""} onChange={(e) => ubah("berlaku_sampai", e.target.value)} /></div>
              <div className="medan">
                <label>Status</label>
                <select value={form.status} onChange={(e) => ubah("status", e.target.value)}>
                  <option value="aktif">aktif</option><option value="nonaktif">nonaktif</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: ".5rem", justifyContent: "flex-end" }}>
              <button type="button" className="tombol abu" onClick={() => setForm(null)}>Batal</button>
              <button className="tombol">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {cetak && (
        <div className="modal-latar" onClick={() => setCetak(null)}>
          <div className="kartu modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="kta-kartu" style={{ margin: "0 auto" }}>
              <div className="judul">KARTU TANDA ANGGOTA</div>
              <div className="sub">SBTP – Federasi Serikat Buruh Independen</div>
              <div className="nama">{cetak.nama}</div>
              <div className="detail">
                {cetak.nik && <>NIK {cetak.nik}<br /></>}
                {cetak.bagian && <>{cetak.bagian}<br /></>}
                Berlaku s/d {tgl(cetak.berlaku_sampai)}
              </div>
              <div className="nomor">{cetak.nomor_kta}</div>
              <div className="slogan-kta">BERANI · JUJUR · CERDAS · MILITAN</div>
            </div>
            <div className="jangan-cetak" style={{ display: "flex", gap: ".5rem", justifyContent: "center", marginTop: "1rem" }}>
              <button className="tombol abu" onClick={() => setCetak(null)}>Tutup</button>
              <button className="tombol" onClick={() => window.print()}>🖨 Cetak</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
