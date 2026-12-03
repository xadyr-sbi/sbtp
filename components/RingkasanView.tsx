"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Ringkasan } from "@/lib/types";

function persen(a: number, b: number) {
  return b ? Math.round((a / b) * 100) : 0;
}

export default function RingkasanView() {
  const [data, setData] = useState<Ringkasan | null>(null);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    createClient()
      .rpc("ringkasan_publik")
      .then(({ data, error }) => {
        if (error) setGalat(error.message);
        else setData(data as Ringkasan);
      });
  }, []);

  if (galat) return <div className="pesan galat">Gagal memuat ringkasan: {galat}</div>;
  if (!data) return <p className="redup">Memuat data…</p>;

  const maxBagian = Math.max(1, ...data.per_bagian.map((b) => b.jumlah));

  return (
    <>
      <div className="grid-stat">
        <div className="kartu stat">
          <div className="label">Total Karyawan</div>
          <div className="angka">{data.total_karyawan.toLocaleString("id-ID")}</div>
          <div className="catatan">L {data.laki_laki} · P {data.perempuan}</div>
        </div>
        <div className="kartu stat merah">
          <div className="label">Anggota Serikat</div>
          <div className="angka">{data.total_anggota.toLocaleString("id-ID")}</div>
          <div className="catatan">{persen(data.total_anggota, data.total_karyawan)}% dari karyawan</div>
        </div>
        <div className="kartu stat hijau">
          <div className="label">KTA Aktif</div>
          <div className="angka">{data.kta_aktif.toLocaleString("id-ID")}</div>
          <div className="catatan">Kartu Tanda Anggota</div>
        </div>
        <div className="kartu stat kuning">
          <div className="label">Keluhan Anggota</div>
          <div className="angka">{data.keluhan_total.toLocaleString("id-ID")}</div>
          <div className="catatan">
            {data.keluhan_baru} baru · {data.keluhan_proses} diproses · {data.keluhan_selesai} selesai
          </div>
        </div>
      </div>

      <div className="dua-kolom">
        <div className="kartu">
          <h2>Karyawan per Bagian</h2>
          {data.per_bagian.length === 0 && <p className="redup">Belum ada data.</p>}
          {data.per_bagian.map((b) => (
            <div className="bar-baris" key={b.bagian}>
              <div className="atas">
                <span>{b.bagian}</span>
                <span className="redup">
                  {b.jumlah} org · {b.anggota} anggota
                </span>
              </div>
              <div className="bar">
                <span style={{ width: `${(b.jumlah / maxBagian) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="kartu">
          <h2>Status Kerja</h2>
          {data.per_status_kerja.length === 0 && <p className="redup">Belum ada data.</p>}
          {data.per_status_kerja.map((s) => (
            <div className="bar-baris" key={s.status}>
              <div className="atas">
                <span>{s.status}</span>
                <span className="redup">
                  {s.jumlah} org · {persen(s.jumlah, data.total_karyawan)}%
                </span>
              </div>
              <div className="bar">
                <span
                  style={{
                    width: `${persen(s.jumlah, data.total_karyawan)}%`,
                    background: "var(--utama-2)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="redup" style={{ fontSize: ".8rem", marginTop: "1rem" }}>
        Diperbarui: {new Date(data.diperbarui).toLocaleString("id-ID")}
      </p>
    </>
  );
}
