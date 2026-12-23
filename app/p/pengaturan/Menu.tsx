import { Ikon } from "@/components/ui";
import type { useStatusDb } from "@/components/PembaruanDb";
import s from "./pengaturan.module.css";

const gambar = {
  organisasi: <path d="m2 8 10-5 10 5v1H2zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20" />,
  akun: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1m0-15a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 4 6" />
    </>
  ),
  pengumuman: <path d="M4 8h5l10-4v14L9 14H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm5 0v6m-4 0 2 7h4l-2-7m13-5v4" />,
  grup: (
    <>
      <path d="M21 11.5a9 9 0 0 1-13 8.1L3 21l1.3-4.8A9 9 0 1 1 21 11.5Z" />
      <path d="M8 12h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.6" />
    </>
  ),
  "kategori-internal": <path d="M3 9h18M2 7a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" />,
  profil: (
    <path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M9 15l1-4 8-8a2.12 2.12 0 0 1 3 3l-8 8z" />
  ),
  database: (
    <>
      <ellipse cx="12" cy="5.5" rx="8.5" ry="3.3" />
      <path d="M3.5 5.5v13c0 4.4 17 4.4 17 0v-13m-17 6.5c0 4.4 17 4.4 17 0" />
    </>
  ),
  monitoring: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <path d="M5 12h3l2-4 3 8 2-4h4" />
    </>
  ),
  cadangan: <path d="M7 18a5 5 0 0 1-1-9.9 6.4 6.4 0 0 1 12.4 1.4A4.4 4.4 0 0 1 18 18m-6 3V11m-4 4 4-4 4 4" />,
  ulang: <path d="M20 10a8 8 0 1 0-1 6m1-12v6h-6" />,
  buka: <path d="M6 18 18 6M6 6h12v12" />,
};

export function Simbol({ nama }: { nama: keyof typeof gambar }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {gambar[nama]}
    </svg>
  );
}

export const menu = [
  {
    id: "organisasi",
    judul: "Identitas organisasi",
    sub: "Kop surat, pengurus dan tanda tangan KTA",
    cari: "nama alamat kota bukti pencatatan ketua sekretaris bendahara perusahaan telepon wa email nomor kode surat ttd laporan",
    warna: "merah",
  },
  {
    id: "akun",
    judul: "Akun pengurus",
    sub: "Lihat daftar dan tambah akun",
    cari: "email kata sandi password akses",
    warna: "biru",
  },
  {
    id: "pengumuman",
    judul: "Pengumuman berjalan",
    sub: "Atur teks dan status di beranda",
    cari: "tulisan berita kuis aktif",
    warna: "jingga",
  },
  { id: "grup", judul: "Grup WhatsApp", sub: "Kelola tautan undangan anggota", cari: "wa link chat", warna: "hijau" },
  {
    id: "kategori-internal",
    judul: "Kategori catatan internal",
    sub: "Tambah atau nonaktifkan kategori",
    cari: "kasus kelompok riwayat",
    warna: "ungu",
  },
  {
    id: "profil",
    judul: "Profil serikat",
    sub: "Profil, foto pengurus dan hasil perjuangan",
    cari: "beranda umsk capaian visi misi",
    warna: "toska",
  },
  {
    id: "database",
    judul: "Database",
    sub: "Periksa dan pasang pembaruan",
    cari: "migrasi update perbarui supabase basis data",
    warna: "langit",
  },
  {
    id: "monitoring",
    judul: "Monitoring server",
    sub: "Buka dasbor Supabase, GitHub dan Vercel",
    cari: "kapasitas kuota storage hosting memori penggunaan",
    warna: "emas",
  },
] as const;
export type Panel = (typeof menu)[number]["id"];

export function Ringkasan({ st, muat }: ReturnType<typeof useStatusDb>) {
  const siap = st?.siap && !st.error;
  const terbaru = siap && !st.belum.length;
  const judul = !st
    ? "Memeriksa database…"
    : st.error
      ? "Pemeriksaan gagal"
      : !siap
        ? "Database perlu disiapkan"
        : terbaru
          ? "Database terbaru"
          : `${st.belum.length} pembaruan tersedia`;
  return (
    <section className={s.banner} aria-label="Status database">
      <span className={s.indikator} data-ok={terbaru}>
        {!st ? <span className="spin" /> : terbaru ? <Ikon n="check" s={23} /> : "!"}
      </span>
      <div className={s.info} role="status">
        <strong>{judul}</strong>
        <span>
          {!st
            ? "Mengambil status pembaruan"
            : terbaru
              ? "Tidak ada pembaruan tertunda"
              : st.error
                ? "Coba lagi atau buka menu Database"
                : "Buka menu Database untuk melihat detail"}
        </span>
      </div>
      {st && !terbaru && !st.error ? (
        <a href="#database" className={s.cek}>
          Lihat detail <Ikon n="right" s={15} />
        </a>
      ) : (
        <button className={s.cek} type="button" disabled={!st} onClick={muat} aria-label="Cek pembaruan">
          <Simbol nama="ulang" />
          <span>Cek pembaruan</span>
        </button>
      )}
    </section>
  );
}

const layanan = [
  [
    "Supabase",
    "Ukuran database, penyimpanan file dan transfer data",
    "https://supabase.com/dashboard/org/hjwboegxvqyegimsydke/usage",
  ],
  ["GitHub", "Repositori dan aktivitas kode SBTP", "https://github.com/xadyr-sbi/sbtp"],
  ["Vercel", "Pemakaian memori, CPU dan transfer data", "https://vercel.com/xadyrs-projects/~/usage"],
];

export function Monitoring() {
  return (
    <section className="card">
      <h2>Monitoring server</h2>
      <p className="hint">
        Buka dasbor resmi untuk melihat data terkini. Gunakan akun yang memiliki akses ke layanan tersebut.
      </p>
      {layanan.map(([nama, info, url]) => (
        <a className={s.layanan} key={nama} href={url} target="_blank" rel="noopener noreferrer">
          <span className={s.info}>
            <strong>{nama}</strong>
            <span>{info}</span>
          </span>
          <Simbol nama="buka" />
        </a>
      ))}
    </section>
  );
}
