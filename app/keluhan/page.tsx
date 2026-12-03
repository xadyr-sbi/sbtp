"use client";

import Link from "next/link";
import { useState } from "react";
import Kepala from "@/components/Kepala";
import { createClient } from "@/lib/supabase/client";
import { KATEGORI_KELUHAN } from "@/lib/types";

export default function KirimKeluhan() {
  const [anonim, setAnonim] = useState(false);
  const [kirim, setKirim] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [galat, setGalat] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat("");
    const f = new FormData(e.currentTarget);
    const isi = String(f.get("isi") || "").trim();
    if (isi.length < 5) {
      setGalat("Isi keluhan terlalu pendek.");
      return;
    }
    setKirim(true);
    const { error } = await createClient()
      .from("keluhan")
      .insert({
        anonim,
        nama: anonim ? null : String(f.get("nama") || "").trim() || null,
        nik: anonim ? null : String(f.get("nik") || "").trim() || null,
        no_hp: anonim ? null : String(f.get("no_hp") || "").trim() || null,
        bagian: String(f.get("bagian") || "").trim() || null,
        kategori: String(f.get("kategori") || "Lainnya"),
        isi,
      });
    setKirim(false);
    if (error) setGalat("Gagal mengirim: " + error.message);
    else setSelesai(true);
  }

  return (
    <>
      <Kepala kanan={<Link href="/" className="tombol abu">← Ringkasan</Link>} />
      <main className="wadah" style={{ maxWidth: 680 }}>
        <section className="hero">
          <div className="slogan">Suara Anggota</div>
          <h1>Kirim Keluhan / Aspirasi</h1>
          <p>Keluhan hanya dibaca oleh pengurus SBTP-FSBI. Bapak/Ibu boleh mengirim tanpa nama.</p>
        </section>

        {selesai ? (
          <div className="kartu tengah">
            <h2>Terima kasih 🙏</h2>
            <p className="redup">Keluhan sudah diterima pengurus dan akan segera ditindaklanjuti.</p>
            <button className="tombol" onClick={() => setSelesai(false)}>Kirim keluhan lain</button>
          </div>
        ) : (
          <form className="kartu" onSubmit={onSubmit}>
            {galat && <div className="pesan galat">{galat}</div>}

            <div className="medan">
              <label className="cek">
                <input type="checkbox" checked={anonim} onChange={(e) => setAnonim(e.target.checked)} />
                Kirim tanpa nama (anonim)
              </label>
            </div>

            {!anonim && (
              <div className="baris-form">
                <div className="medan">
                  <label>Nama</label>
                  <input name="nama" autoComplete="name" />
                </div>
                <div className="medan">
                  <label>NIK Karyawan</label>
                  <input name="nik" />
                </div>
                <div className="medan">
                  <label>No. HP / WA</label>
                  <input name="no_hp" inputMode="tel" />
                </div>
              </div>
            )}

            <div className="baris-form">
              <div className="medan">
                <label>Bagian</label>
                <input name="bagian" placeholder="mis. Produksi, Gudang" />
              </div>
              <div className="medan">
                <label>Kategori</label>
                <select name="kategori" defaultValue="Lainnya">
                  {KATEGORI_KELUHAN.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="medan">
              <label>Isi keluhan *</label>
              <textarea name="isi" required maxLength={5000} placeholder="Ceritakan masalahnya: apa, kapan, di mana, siapa yang terlibat…" />
            </div>

            <button className="tombol" disabled={kirim}>{kirim ? "Mengirim…" : "Kirim Keluhan"}</button>
          </form>
        )}
      </main>
    </>
  );
}
