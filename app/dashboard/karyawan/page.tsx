"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { bacaExcel, unduhExcel } from "@/lib/excel";
import { tgl, type Karyawan } from "@/lib/types";

const KOSONG: Omit<Karyawan, "id"> = {
  nik: "", nama: "", bagian: "", jabatan: "", status_kerja: "", jenis_kelamin: "",
  tanggal_masuk: null, no_hp: "", anggota: false, data_lain: {},
};

async function ambilSemua() {
  const sb = createClient();
  const semua: Karyawan[] = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await sb.from("karyawan").select("*").order("nama").range(dari, dari + 999);
    if (error) throw error;
    semua.push(...(data as Karyawan[]));
    if (!data || data.length < 1000) break;
  }
  return semua;
}

export default function HalamanKaryawan() {
  const [daftar, setDaftar] = useState<Karyawan[]>([]);
  const [muat, setMuat] = useState(true);
  const [cari, setCari] = useState("");
  const [filterBagian, setFilterBagian] = useState("");
  const [filterAnggota, setFilterAnggota] = useState("");
  const [edit, setEdit] = useState<(Omit<Karyawan, "id"> & { id?: string }) | null>(null);
  const [pesan, setPesan] = useState<{ jenis: "ok" | "galat"; teks: string } | null>(null);
  const [impor, setImpor] = useState(false);
  const [gantiSemua, setGantiSemua] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const muatUlang = useCallback(async () => {
    setMuat(true);
    try {
      setDaftar(await ambilSemua());
    } catch (e) {
      setPesan({ jenis: "galat", teks: (e as Error).message });
    }
    setMuat(false);
  }, []);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  const bagianList = useMemo(
    () => [...new Set(daftar.map((k) => k.bagian).filter(Boolean))].sort() as string[],
    [daftar]
  );

  const tampil = useMemo(() => {
    const q = cari.toLowerCase();
    return daftar.filter(
      (k) =>
        (!q || [k.nama, k.nik, k.jabatan, k.no_hp].some((v) => v?.toLowerCase().includes(q))) &&
        (!filterBagian || k.bagian === filterBagian) &&
        (!filterAnggota || String(k.anggota) === filterAnggota)
    );
  }, [daftar, cari, filterBagian, filterAnggota]);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const { id, ...isi } = edit;
    const bersih = {
      ...isi,
      nik: isi.nik?.trim() || null,
      bagian: isi.bagian?.trim() || null,
      jabatan: isi.jabatan?.trim() || null,
      status_kerja: isi.status_kerja?.trim() || null,
      jenis_kelamin: isi.jenis_kelamin || null,
      no_hp: isi.no_hp?.trim() || null,
      tanggal_masuk: isi.tanggal_masuk || null,
    };
    const sb = createClient();
    const { error } = id
      ? await sb.from("karyawan").update(bersih).eq("id", id)
      : await sb.from("karyawan").insert(bersih);
    if (error) {
      setPesan({ jenis: "galat", teks: error.message.includes("duplicate") ? "NIK sudah dipakai karyawan lain." : error.message });
      return;
    }
    setEdit(null);
    setPesan({ jenis: "ok", teks: "Data karyawan tersimpan." });
    muatUlang();
  }

  async function hapus(k: Karyawan) {
    if (!confirm(`Hapus data ${k.nama}?`)) return;
    const { error } = await createClient().from("karyawan").delete().eq("id", k.id);
    if (error) setPesan({ jenis: "galat", teks: error.message });
    else muatUlang();
  }

  async function ubahAnggota(k: Karyawan) {
    const { error } = await createClient().from("karyawan").update({ anggota: !k.anggota }).eq("id", k.id);
    if (error) setPesan({ jenis: "galat", teks: error.message });
    else setDaftar((d) => d.map((x) => (x.id === k.id ? { ...x, anggota: !x.anggota } : x)));
  }

  async function onImpor(file: File) {
    setImpor(true);
    setPesan(null);
    try {
      const { baris, dilewati, kolomDikenal, kolomLain } = await bacaExcel(file);
      if (!baris.length) throw new Error("Tidak ada baris yang terbaca. Pastikan ada kolom 'Nama'.");
      if (gantiSemua) {
        if (!confirm(`Semua ${daftar.length} data karyawan lama akan DIHAPUS lalu diganti ${baris.length} data dari Excel. Lanjutkan?`)) {
          setImpor(false);
          return;
        }
      }
      const sb = createClient();
      if (gantiSemua) {
        const { error } = await sb.from("karyawan").delete().not("id", "is", null);
        if (error) throw error;
      }
      // NIK sama dalam satu file -> pakai baris terakhir
      const perNik = new Map<string, (typeof baris)[number]>();
      const tanpaNik: typeof baris = [];
      for (const b of baris) (b.nik ? perNik.set(b.nik, b) : tanpaNik.push(b));
      const denganNik = [...perNik.values()];

      for (let i = 0; i < denganNik.length; i += 500) {
        const { error } = await sb.from("karyawan").upsert(denganNik.slice(i, i + 500), { onConflict: "nik" });
        if (error) throw error;
      }
      for (let i = 0; i < tanpaNik.length; i += 500) {
        const { error } = await sb.from("karyawan").insert(tanpaNik.slice(i, i + 500));
        if (error) throw error;
      }
      setPesan({
        jenis: "ok",
        teks:
          `Impor selesai: ${denganNik.length + tanpaNik.length} karyawan masuk` +
          (dilewati ? `, ${dilewati} baris dilewati (tanpa nama)` : "") +
          `. Kolom dikenali: ${kolomDikenal.join(", ") || "-"}.` +
          (kolomLain.length ? ` Kolom lain disimpan sebagai data tambahan: ${kolomLain.join(", ")}.` : ""),
      });
      muatUlang();
    } catch (e) {
      setPesan({ jenis: "galat", teks: "Impor gagal: " + (e as Error).message });
    }
    setImpor(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function ekspor() {
    unduhExcel(
      `karyawan-sbtp-${new Date().toISOString().slice(0, 10)}.xlsx`,
      tampil.map((k) => ({
        NIK: k.nik, Nama: k.nama, Bagian: k.bagian, Jabatan: k.jabatan, "Status Kerja": k.status_kerja,
        JK: k.jenis_kelamin, "Tgl Masuk": k.tanggal_masuk, "No HP": k.no_hp, Anggota: k.anggota ? "Ya" : "Tidak",
        ...k.data_lain,
      }))
    );
  }

  const ubah = (kolom: keyof Karyawan, nilai: unknown) => setEdit((e) => (e ? { ...e, [kolom]: nilai } : e));

  return (
    <>
      <h1>Data Karyawan</h1>
      <p className="redup" style={{ marginTop: 0 }}>
        {daftar.length} karyawan · {daftar.filter((k) => k.anggota).length} anggota serikat
      </p>

      {pesan && <div className={`pesan ${pesan.jenis}`}>{pesan.teks}</div>}

      <div className="alat">
        <input type="search" placeholder="Cari nama / NIK / HP…" value={cari} onChange={(e) => setCari(e.target.value)} />
        <select value={filterBagian} onChange={(e) => setFilterBagian(e.target.value)} style={{ width: "auto" }}>
          <option value="">Semua bagian</option>
          {bagianList.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select value={filterAnggota} onChange={(e) => setFilterAnggota(e.target.value)} style={{ width: "auto" }}>
          <option value="">Anggota & bukan</option>
          <option value="true">Anggota saja</option>
          <option value="false">Bukan anggota</option>
        </select>
        <button className="tombol" onClick={() => setEdit({ ...KOSONG })}>+ Tambah</button>
        <button className="tombol abu" disabled={impor} onClick={() => fileRef.current?.click()}>
          {impor ? "Mengimpor…" : "⬆ Impor Excel"}
        </button>
        <label className="cek" style={{ margin: 0 }}>
          <input type="checkbox" checked={gantiSemua} onChange={(e) => setGantiSemua(e.target.checked)} />
          ganti semua data lama
        </label>
        <button className="tombol abu" onClick={ekspor}>⬇ Unduh Excel</button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          hidden
          onChange={(e) => e.target.files?.[0] && onImpor(e.target.files[0])}
        />
      </div>

      <div className="tabel-bungkus">
        <table>
          <thead>
            <tr>
              <th>NIK</th><th>Nama</th><th>Bagian</th><th>Jabatan</th><th>Status</th>
              <th>JK</th><th>Tgl Masuk</th><th>No HP</th><th>Anggota</th><th></th>
            </tr>
          </thead>
          <tbody>
            {muat && <tr><td colSpan={10} className="tengah redup">Memuat…</td></tr>}
            {!muat && tampil.length === 0 && (
              <tr><td colSpan={10} className="tengah redup">Belum ada data. Klik “Impor Excel” untuk memasukkan file ALL karyawan.</td></tr>
            )}
            {tampil.map((k) => (
              <tr key={k.id}>
                <td>{k.nik || "-"}</td>
                <td><b>{k.nama}</b></td>
                <td>{k.bagian || "-"}</td>
                <td>{k.jabatan || "-"}</td>
                <td>{k.status_kerja || "-"}</td>
                <td>{k.jenis_kelamin || "-"}</td>
                <td>{tgl(k.tanggal_masuk)}</td>
                <td>{k.no_hp || "-"}</td>
                <td>
                  <button className={`lencana ${k.anggota ? "ya" : "tidak"}`} style={{ border: 0, cursor: "pointer" }} onClick={() => ubahAnggota(k)} title="Klik untuk mengubah">
                    {k.anggota ? "Ya" : "Tidak"}
                  </button>
                </td>
                <td>
                  <button className="tombol abu kecil" onClick={() => setEdit({ ...k })}>Ubah</button>{" "}
                  <button className="tombol bahaya kecil" onClick={() => hapus(k)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <div className="modal-latar" onClick={() => setEdit(null)}>
          <form className="kartu modal" onClick={(e) => e.stopPropagation()} onSubmit={simpan}>
            <h2>{edit.id ? "Ubah Karyawan" : "Tambah Karyawan"}</h2>
            <div className="baris-form">
              <div className="medan"><label>Nama *</label><input required value={edit.nama} onChange={(e) => ubah("nama", e.target.value)} /></div>
              <div className="medan"><label>NIK</label><input value={edit.nik ?? ""} onChange={(e) => ubah("nik", e.target.value)} /></div>
              <div className="medan"><label>Bagian</label><input list="daftar-bagian" value={edit.bagian ?? ""} onChange={(e) => ubah("bagian", e.target.value)} /></div>
              <div className="medan"><label>Jabatan</label><input value={edit.jabatan ?? ""} onChange={(e) => ubah("jabatan", e.target.value)} /></div>
              <div className="medan"><label>Status Kerja</label><input placeholder="PKWTT / PKWT / Harian" value={edit.status_kerja ?? ""} onChange={(e) => ubah("status_kerja", e.target.value)} /></div>
              <div className="medan">
                <label>Jenis Kelamin</label>
                <select value={edit.jenis_kelamin ?? ""} onChange={(e) => ubah("jenis_kelamin", e.target.value)}>
                  <option value="">-</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
                </select>
              </div>
              <div className="medan"><label>Tanggal Masuk</label><input type="date" value={edit.tanggal_masuk ?? ""} onChange={(e) => ubah("tanggal_masuk", e.target.value)} /></div>
              <div className="medan"><label>No. HP / WA</label><input value={edit.no_hp ?? ""} onChange={(e) => ubah("no_hp", e.target.value)} /></div>
            </div>
            <div className="medan">
              <label className="cek"><input type="checkbox" checked={edit.anggota} onChange={(e) => ubah("anggota", e.target.checked)} /> Anggota serikat</label>
            </div>
            {Object.keys(edit.data_lain || {}).length > 0 && (
              <details className="medan">
                <summary className="redup">Data tambahan dari Excel</summary>
                <table><tbody>
                  {Object.entries(edit.data_lain).map(([k, v]) => <tr key={k}><td className="redup">{k}</td><td>{String(v ?? "")}</td></tr>)}
                </tbody></table>
              </details>
            )}
            <datalist id="daftar-bagian">{bagianList.map((b) => <option key={b} value={b} />)}</datalist>
            <div style={{ display: "flex", gap: ".5rem", justifyContent: "flex-end" }}>
              <button type="button" className="tombol abu" onClick={() => setEdit(null)}>Batal</button>
              <button className="tombol">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
