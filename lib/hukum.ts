// Referensi hukum ketenagakerjaan untuk pencarian di web SBTP-FSBI.
// Data pasal diambil dari dokumen resmi UU 27/2026 (lihat SUMBER), diproses
// dengan OCR + penataan. Untuk rujukan resmi, selalu cek PDF di tautan SUMBER.

export type Pasal = {
  uu: string;         // id undang-undang (lihat DAFTAR_UU)
  no: number;
  bab: string;        // angka romawi
  babJudul: string;
  teks: string;
  penjelasan?: string;
  sanksi?: number[];  // nomor pasal sanksi/pidana terkait
};

export type SumberUU = {
  id: string;
  singkat: string;
  judul: string;
  berlaku: string;
  data: string;
  resmi: string;
};

// Daftar UU yang bisa dicari. Tambah entri + file JSON-nya untuk menambah UU.
export const DAFTAR_UU: SumberUU[] = [
  {
    id: "uu27-2026", singkat: "UU 27/2026",
    judul: "UU No. 27 Tahun 2026 — Pelindungan Ketenagakerjaan",
    berlaku: "28 Oktober 2026", data: "/hukum/uu27.json",
    resmi: "https://jdih.setneg.go.id/detailperaturan?jns=UU&no=27&thn=2026",
  },
  {
    id: "uu21-2000", singkat: "UU 21/2000",
    judul: "UU No. 21 Tahun 2000 — Serikat Pekerja/Serikat Buruh",
    berlaku: "4 Agustus 2000", data: "/hukum/uu21.json",
    resmi: "https://peraturan.go.id/files/uu21-2000.pdf",
  },
];

export const UU_BY_ID: Record<string, SumberUU> = Object.fromEntries(DAFTAR_UU.map((u) => [u.id, u]));

// Kamus istilah populer: kata sehari-hari anggota -> istilah di dalam UU.
export const ISTILAH: Record<string, string[]> = {
  demo: ["menyampaikan pendapat", "unjuk rasa", "mogok kerja"],
  demonstrasi: ["menyampaikan pendapat", "unjuk rasa"],
  aksi: ["mogok kerja", "unjuk rasa"],
  mogok: ["mogok kerja"],
  dipecat: ["pemutusan hubungan kerja"],
  pecat: ["pemutusan hubungan kerja"],
  dikeluarkan: ["pemutusan hubungan kerja"],
  phk: ["pemutusan hubungan kerja"],
  pesangon: ["uang pesangon", "penghargaan masa kerja"],
  gaji: ["upah"],
  gajian: ["upah"],
  "gaji telat": ["upah", "keterlambatan"],
  "gaji dipotong": ["pemotongan upah", "upah"],
  lembur: ["waktu kerja lembur", "kerja lembur"],
  cuti: ["istirahat", "cuti"],
  "cuti melahirkan": ["istirahat", "melahirkan"],
  "cuti hamil": ["melahirkan", "kandungan"],
  melahirkan: ["melahirkan", "kandungan"],
  haid: ["haid"],
  hamil: ["melahirkan", "kandungan", "keguguran"],
  keguguran: ["keguguran", "kandungan"],
  menyusui: ["menyusui", "anaknya"],
  thr: ["tunjangan hari raya", "keagamaan"],
  "tunjangan hari raya": ["tunjangan hari raya keagamaan"],
  kontrak: ["perjanjian kerja waktu tertentu"],
  pkwt: ["perjanjian kerja waktu tertentu"],
  tetap: ["perjanjian kerja waktu tidak tertentu"],
  pkwtt: ["perjanjian kerja waktu tidak tertentu"],
  outsourcing: ["alih daya"],
  "alih daya": ["alih daya"],
  magang: ["pemagangan"],
  pelatihan: ["pelatihan kerja"],
  bpjs: ["jaminan sosial"],
  jamsostek: ["jaminan sosial"],
  "jaminan sosial": ["jaminan sosial"],
  pensiun: ["jaminan pensiun", "jaminan hari tua"],
  k3: ["keselamatan dan kesehatan kerja"],
  keselamatan: ["keselamatan dan kesehatan kerja"],
  kecelakaan: ["kecelakaan kerja"],
  serikat: ["serikat pekerja", "serikat buruh"],
  "serikat buruh": ["serikat pekerja/serikat buruh"],
  union: ["serikat pekerja/serikat buruh"],
  anak: ["mempekerjakan anak"],
  "pekerja anak": ["mempekerjakan anak"],
  perempuan: ["pekerja perempuan", "perempuan"],
  wanita: ["pekerja perempuan"],
  malam: ["malam hari", "pukul"],
  asing: ["tenaga kerja asing"],
  tka: ["tenaga kerja asing"],
  disabilitas: ["penyandang disabilitas"],
  difabel: ["penyandang disabilitas"],
  ijazah: ["dokumen", "menahan"],
  "ijazah ditahan": ["dokumen", "jaminan"],
  bipartit: ["perundingan bipartit", "lembaga kerja sama bipartit"],
  mediasi: ["mediasi", "perselisihan hubungan industrial"],
  perselisihan: ["perselisihan hubungan industrial"],
  diskriminasi: ["diskriminasi", "perlakuan yang sama"],
  shift: ["waktu kerja"],
  "waktu kerja": ["waktu kerja"],
  "jam kerja": ["waktu kerja"],
  istirahat: ["istirahat"],
  libur: ["istirahat mingguan", "hari libur"],
  upah: ["upah"],
  umk: ["upah minimum"],
  umr: ["upah minimum"],
  "upah minimum": ["upah minimum"],
  denda: ["pidana denda"],
  sanksi: ["pidana", "sanksi administratif"],
  pidana: ["pidana"],
  skorsing: ["skorsing"],
  mutasi: ["pemindahan", "penempatan"],
  sakit: ["sakit", "berhalangan"],
};

const STOP = new Set(["yang", "dan", "di", "ke", "dari", "untuk", "atau", "pada", "dengan", "saya", "apa", "apakah", "bagaimana", "cara", "jika", "kalau", "tentang", "hak", "aturan", "soal", "masalah", "bisa", "boleh", "oleh", "dalam", "adalah", "itu", "ini", "ada", "mau", "kerja"]);

export function normalkan(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9/\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Kumpulkan istilah pencarian: kata asli + ekspansi kamus. */
export function istilahCari(query: string): string[] {
  const q = normalkan(query);
  const set = new Set<string>();
  if (!q) return [];
  if (Object.prototype.hasOwnProperty.call(ISTILAH,q)) ISTILAH[q].forEach((t) => set.add(t));
  set.add(q);
  for (const w of q.split(" ")) {
    if (w.length < 3 || STOP.has(w)) continue;
    set.add(w);
    if (Object.prototype.hasOwnProperty.call(ISTILAH,w)) ISTILAH[w].forEach((t) => set.add(t));
  }
  return [...set].filter(Boolean);
}

export type Hasil = { p: Pasal; skor: number };

export function cariPasal(query: string, data: Pasal[]): Hasil[] {
  const terms = istilahCari(query);
  if (!terms.length) return [];
  const hasil: Hasil[] = [];
  for (const p of data) {
    const teks = p.teks.toLowerCase();
    const judul = p.babJudul.toLowerCase();
    let skor = 0;
    for (const t of terms) {
      const n = teks.split(t).length - 1;
      skor += n * 2;
      if (judul.includes(t)) skor += 4;
      if (teks.slice(0, 140).includes(t)) skor += 2;
    }
    if (skor > 0) hasil.push({ p, skor });
  }
  hasil.sort((a, b) => b.skor - a.skor || a.p.no - b.p.no);
  return hasil.slice(0, 40);
}

// Langkah penyelesaian masalah (dasar: alur perselisihan hubungan industrial).
export type Langkah = { judul: string; isi: string };

export const LANGKAH_SERIKAT: Langkah[] = [
  { judul: "1. Catat & kumpulkan bukti", isi: "Tulis kronologi: tanggal, tempat, siapa yang terlibat. Simpan bukti — slip gaji, surat, foto, pesan, nama saksi." },
  { judul: "2. Laporkan ke pengurus SBTP-FSBI", isi: "Sampaikan lewat menu Keluhan di web ini, atau langsung ke pengurus. Pengurus akan menindaklanjuti dan mendampingi Anda." },
  { judul: "3. Perundingan bipartit", isi: "Pengurus membawa masalah ke perundingan dengan perusahaan. Hasilnya dibuat tertulis. Perundingan ini maksimal 30 hari." },
  { judul: "4. Catatkan ke Disnaker (mediasi)", isi: "Bila bipartit gagal/buntu, perselisihan dicatatkan ke Dinas Tenaga Kerja untuk mediasi. Mediator mengeluarkan anjuran tertulis." },
  { judul: "5. Pengadilan Hubungan Industrial (PHI)", isi: "Bila belum selesai, perkara dapat diajukan ke PHI. Pengurus/kuasa hukum serikat mendampingi sampai putusan." },
];

export const LANGKAH_TANPA_SERIKAT: Langkah[] = [
  { judul: "1. Catat & kumpulkan bukti", isi: "Tulis kronologi lengkap: tanggal, tempat, siapa terlibat. Simpan slip gaji, surat/SP, kontrak, foto, pesan, dan nama saksi." },
  { judul: "2. Ajukan perundingan bipartit sendiri", isi: "Sampaikan keberatan ke atasan/HRD secara tertulis dan minta perundingan. Anda boleh didampingi. Buat catatan hasilnya." },
  { judul: "3. Minta pendampingan serikat/federasi", isi: "Pekerja tanpa serikat di perusahaannya tetap bisa minta bantuan federasi seperti FSBI atau LBH. Hubungi kontak pengurus di bawah." },
  { judul: "4. Catatkan ke Disnaker (mediasi)", isi: "Bila bipartit buntu, catatkan perselisihan ke Dinas Tenaga Kerja setempat. Mediator memfasilitasi dan mengeluarkan anjuran tertulis." },
  { judul: "5. Pengadilan Hubungan Industrial (PHI)", isi: "Bila belum selesai, gugatan dapat diajukan ke PHI di pengadilan negeri setempat." },
  { judul: "Pertimbangkan: bentuk serikat", isi: "Posisi tawar pekerja jauh lebih kuat bila ada serikat. FSBI siap membantu proses pembentukannya di perusahaan Anda." },
];

// ===== Ringkasan topik (bahasa awam), muncul di atas hasil pencarian =====
export type Rangkuman = { kunci: string[]; judul: string; isi: string; lihat: string };

export const RANGKUMAN: Rangkuman[] = [
  { kunci: ["phk", "pemutusan hubungan kerja", "pesangon", "dipecat", "uang pesangon", "penghargaan masa kerja"],
    judul: "PHK & pesangon",
    isi: "Perusahaan tidak boleh melakukan PHK sembarangan — harus ada alasan yang sah dan menempuh upaya pencegahan lebih dulu. Pekerja yang di-PHK berhak atas uang pesangon, uang penghargaan masa kerja, dan uang penggantian hak; besarnya tergantung alasan PHK dan lama masa kerja. Perkirakan hak Anda lewat alat Hitung Pesangon di menu Tools.",
    lihat: "UU 27/2026 Pasal 228 (pencegahan) & Pasal 232 (hak PHK)" },
  { kunci: ["upah", "gaji", "upah minimum", "umk", "umr", "gaji telat", "gaji dipotong"],
    judul: "Upah & upah minimum",
    isi: "Setiap pekerja berhak atas upah yang layak. Pengusaha dilarang membayar upah lebih rendah dari upah minimum yang ditetapkan pemerintah (termasuk upah minimum kabupaten/sektor). Ada pula aturan yang membatasi pemotongan upah.",
    lihat: "UU 27/2026 Pasal 134, 137–138" },
  { kunci: ["lembur", "kerja lembur", "upah lembur", "overtime"],
    judul: "Lembur",
    isi: "Kerja melebihi jam kerja normal termasuk lembur dan wajib dibayar upah lembur. Syaratnya harus ada persetujuan pekerja, dan ada batas jam lembur maksimal. Hitung perkiraan upah lembur Anda di alat Kalender Lembur (menu Tools).",
    lihat: "UU 27/2026 Pasal 115–116" },
  { kunci: ["jam kerja", "waktu kerja", "shift", "istirahat", "libur"],
    judul: "Jam kerja & istirahat",
    isi: "Jam kerja normal adalah 7 jam sehari untuk 6 hari kerja, atau 8 jam sehari untuk 5 hari kerja (40 jam seminggu). Pekerja berhak atas istirahat antar jam kerja, istirahat mingguan, dan cuti.",
    lihat: "UU 27/2026 Pasal 115, 118" },
  { kunci: ["haid", "cuti haid", "menstruasi"],
    judul: "Cuti haid",
    isi: "Pekerja perempuan yang pada masa haid merasa sakit dan memberitahu perusahaan tidak wajib bekerja pada hari pertama dan kedua masa haid (paling lama 2 hari).",
    lihat: "UU 27/2026 Pasal 120" },
  { kunci: ["cuti hamil", "melahirkan", "cuti melahirkan", "keguguran", "hamil", "menyusui"],
    judul: "Cuti melahirkan & keguguran",
    isi: "Pekerja perempuan berhak atas cuti melahirkan, dan berhak atas waktu istirahat bila mengalami keguguran kandungan. Perusahaan wajib memberikannya, serta memberi kesempatan yang sama tanpa diskriminasi dan fasilitas menyusui.",
    lihat: "UU 27/2026 Pasal 114, 121" },
  { kunci: ["thr", "tunjangan hari raya", "hari raya"],
    judul: "THR (Tunjangan Hari Raya)",
    isi: "Pekerja berhak atas tunjangan hari raya keagamaan yang dibayar menjelang hari raya. Umumnya sebesar 1 bulan upah bagi yang bermasa kerja 12 bulan atau lebih, dan proporsional bagi yang kurang; rinciannya diatur dalam peraturan pengupahan.",
    lihat: "Peraturan pengupahan (PP) & UU 27/2026 soal upah" },
  { kunci: ["pkwt", "kontrak", "pekerja kontrak", "perjanjian kerja waktu tertentu"],
    judul: "Kontrak (PKWT)",
    isi: "Pekerja kontrak (PKWT) dibatasi paling lama 2 tahun, dan hanya dapat diperpanjang paling banyak 2 kali dengan masing-masing paling lama 1 tahun. Saat kontrak berakhir, pekerja berhak atas uang kompensasi.",
    lihat: "UU 27/2026 Pasal 80–82" },
  { kunci: ["alih daya", "outsourcing", "outsorcing", "pekerja alih daya"],
    judul: "Alih daya (outsourcing)",
    isi: "Perusahaan boleh menyerahkan sebagian pelaksanaan pekerjaan kepada perusahaan alih daya dengan syarat tertentu. Hak-hak pekerja alih daya tetap wajib dilindungi.",
    lihat: "UU 27/2026 Pasal 94–97" },
  { kunci: ["k3", "keselamatan", "kesehatan kerja", "kecelakaan", "apd"],
    judul: "Keselamatan & kesehatan kerja (K3)",
    isi: "Setiap pekerja berhak atas pelindungan keselamatan dan kesehatan kerja. Pengusaha wajib menerapkan K3 di tempat kerja untuk mencegah kecelakaan dan penyakit akibat kerja.",
    lihat: "UU 27/2026 Pasal 125" },
  { kunci: ["mogok", "mogok kerja", "demo", "unjuk rasa", "aksi"],
    judul: "Mogok kerja & menyuarakan hak",
    isi: "Mogok kerja yang sah, tertib, dan damai adalah hak dasar pekerja dan serikat. Pekerja tidak boleh dihukum atau di-PHK karena memperjuangkan haknya secara sah. Hak menyampaikan pendapat di muka umum diatur lebih lengkap dalam UU 9/1998.",
    lihat: "UU 27/2026 Pasal 149, 168, 210 & UU 21/2000 Pasal 28" },
  { kunci: ["serikat", "serikat pekerja", "serikat buruh", "berserikat", "union", "bubar serikat", "pembubaran"],
    judul: "Hak berserikat",
    isi: "Setiap pekerja berhak membentuk dan menjadi anggota serikat pekerja/buruh. Siapapun dilarang menghalangi pekerja berserikat — misalnya lewat PHK, mutasi, pengurangan upah, atau intimidasi — dan pelanggarnya diancam pidana penjara serta denda.",
    lihat: "UU 21/2000 Pasal 5, 28, 43" },
  { kunci: ["anak", "pekerja anak", "mempekerjakan anak", "buruh anak"],
    judul: "Pekerja anak",
    isi: "Pada dasarnya pengusaha dilarang mempekerjakan anak. Ada pengecualian yang sangat terbatas untuk pekerjaan ringan dengan syarat ketat, seperti izin orang tua, waktu terbatas, dan tidak mengganggu sekolah.",
    lihat: "UU 27/2026 Pasal 106–109" },
  { kunci: ["bpjs", "jaminan sosial", "jamsostek", "jaminan kesehatan", "jht", "jkk", "jaminan pensiun"],
    judul: "Jaminan sosial (BPJS)",
    isi: "Pekerja berhak atas jaminan sosial, mencakup jaminan kesehatan dan jaminan ketenagakerjaan (kecelakaan kerja, kematian, hari tua, dan pensiun). Pengusaha wajib mendaftarkan pekerjanya. Rinciannya diatur dalam UU SJSN dan UU BPJS.",
    lihat: "UU 27/2026 (jaminan sosial) & UU 40/2004, UU 24/2011" },
  { kunci: ["perselisihan", "penyelesaian", "bipartit", "mediasi", "phi", "pengadilan hubungan industrial", "sengketa"],
    judul: "Menyelesaikan perselisihan",
    isi: "Perselisihan hubungan industrial diselesaikan bertahap: perundingan bipartit lebih dulu, lalu dicatatkan ke Disnaker untuk mediasi, dan bila belum selesai dapat diajukan ke Pengadilan Hubungan Industrial (PHI). Lihat tombol “Cara menyelesaikan masalah” di atas untuk langkah lengkapnya.",
    lihat: "UU 2/2004 (PPHI)" },
];

export function ringkasUntuk(query: string): Rangkuman | null {
  const q = normalkan(query);
  if (!q) return null;
  const qw = new Set(q.split(" ").filter((w) => w.length >= 3));
  let best: Rangkuman | null = null, skorBest = 0;
  for (const r of RANGKUMAN) {
    let skor = 0;
    for (const k of r.kunci) {
      if (q.includes(k) || k.includes(q)) skor += 3;
      for (const kw of k.split(" ")) if (qw.has(kw)) skor += 1;
    }
    if (skor > skorBest) { skorBest = skor; best = r; }
  }
  return skorBest > 0 ? best : null;
}
