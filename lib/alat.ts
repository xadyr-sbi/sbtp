// Mesin hitung Tools: kalender lembur & pesangon PHK.
// Dasar: UU 27/2026 (Pelindungan Ketenagakerjaan, berlaku 28 Okt 2026) dan PP 35/2021.

// ---------------- tanggal ----------------
export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const HARI3 = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const p2 = (n: number) => String(n).padStart(2, "0");
export const isoD = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const dariIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const tglPanjang = (s: string) => { const d = dariIso(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
export const tglPendek = (s: string) => { const d = dariIso(s); return `${HARI3[d.getDay()]} ${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)}`; };

// ---------------- libur nasional & cuti bersama (SKB 3 Menteri) ----------------
// cb = cuti bersama (bukan hari libur resmi; tetap hari kerja kecuali perusahaan meliburkan)
export const LIBUR: Record<string, { n: string; cb?: boolean }> = {
  // 2026 — SKB No. 1497/2025, 2/2025, 5/2025
  "2026-01-01": { n: "Tahun Baru 2026 Masehi" },
  "2026-01-16": { n: "Isra Mikraj Nabi Muhammad saw." },
  "2026-02-16": { n: "Cuti bersama Tahun Baru Imlek", cb: true },
  "2026-02-17": { n: "Tahun Baru Imlek 2577 Kongzili" },
  "2026-03-18": { n: "Cuti bersama Hari Suci Nyepi", cb: true },
  "2026-03-19": { n: "Hari Suci Nyepi (Tahun Baru Saka 1948)" },
  "2026-03-20": { n: "Cuti bersama Idulfitri 1447 H", cb: true },
  "2026-03-21": { n: "Idulfitri 1447 H" },
  "2026-03-22": { n: "Idulfitri 1447 H" },
  "2026-03-23": { n: "Cuti bersama Idulfitri 1447 H", cb: true },
  "2026-03-24": { n: "Cuti bersama Idulfitri 1447 H", cb: true },
  "2026-04-03": { n: "Wafat Yesus Kristus" },
  "2026-04-05": { n: "Kebangkitan Yesus Kristus (Paskah)" },
  "2026-05-01": { n: "Hari Buruh Internasional" },
  "2026-05-14": { n: "Kenaikan Yesus Kristus" },
  "2026-05-15": { n: "Cuti bersama Kenaikan Yesus Kristus", cb: true },
  "2026-05-27": { n: "Iduladha 1447 H" },
  "2026-05-28": { n: "Cuti bersama Iduladha 1447 H", cb: true },
  "2026-05-31": { n: "Hari Raya Waisak 2570 BE" },
  "2026-06-01": { n: "Hari Lahir Pancasila" },
  "2026-06-16": { n: "1 Muharam Tahun Baru Islam 1448 H" },
  "2026-08-17": { n: "Proklamasi Kemerdekaan RI" },
  "2026-08-25": { n: "Maulid Nabi Muhammad saw." },
  "2026-12-24": { n: "Cuti bersama Kelahiran Yesus Kristus", cb: true },
  "2026-12-25": { n: "Kelahiran Yesus Kristus" },
  // 2027 — SKB No. 1205/2026, 3/2026, 2/2026
  "2027-01-01": { n: "Tahun Baru 2027 Masehi" },
  "2027-01-05": { n: "Isra Mikraj Nabi Muhammad saw. 1448 H" },
  "2027-02-05": { n: "Cuti bersama Tahun Baru Imlek", cb: true },
  "2027-02-06": { n: "Tahun Baru Imlek 2578 Kongzili" },
  "2027-03-08": { n: "Hari Suci Nyepi (Tahun Baru Saka 1949)" },
  "2027-03-09": { n: "Cuti bersama Idulfitri 1448 H", cb: true },
  "2027-03-10": { n: "Idulfitri 1448 H" },
  "2027-03-11": { n: "Idulfitri 1448 H" },
  "2027-03-12": { n: "Cuti bersama Idulfitri 1448 H", cb: true },
  "2027-03-15": { n: "Cuti bersama Idulfitri 1448 H", cb: true },
  "2027-03-25": { n: "Cuti bersama Wafat Yesus Kristus", cb: true },
  "2027-03-26": { n: "Wafat Yesus Kristus" },
  "2027-03-28": { n: "Kebangkitan Yesus Kristus (Paskah)" },
  "2027-05-01": { n: "Hari Buruh Internasional" },
  "2027-05-06": { n: "Kenaikan Yesus Kristus" },
  "2027-05-17": { n: "Iduladha 1448 H" },
  "2027-05-18": { n: "Cuti bersama Iduladha 1448 H", cb: true },
  "2027-05-19": { n: "Cuti bersama Hari Raya Waisak", cb: true },
  "2027-05-20": { n: "Hari Raya Waisak 2571 BE" },
  "2027-06-01": { n: "Hari Lahir Pancasila" },
  "2027-06-06": { n: "1 Muharam Tahun Baru Islam 1449 H" },
  "2027-08-15": { n: "Maulid Nabi Muhammad saw." },
  "2027-08-17": { n: "Proklamasi Kemerdekaan RI" },
  "2027-12-24": { n: "Cuti bersama Kelahiran Yesus Kristus", cb: true },
  "2027-12-25": { n: "Kelahiran Yesus Kristus" },
  "2027-12-26": { n: "Isra Mikraj Nabi Muhammad saw. 1449 H" },
};
export const TAHUN_LIBUR = [2026, 2027];

// ---------------- upah acuan (Kab. Madiun) ----------------
export const UPAH_ACUAN = [
  { l: "UMK 2026", v: 2553221 },
  { l: "UMSK 2026", v: 2686460 },
  { l: "UMK 2027", v: 2740308 },
  { l: "UMSK 2027", v: 2877323 },
];

// ---------------- lembur ----------------
export type Pola = 5 | 6;
export type Setelan = {
  pokok: number;       // upah pokok per bulan
  tmk: number;         // tunjangan masa kerja (= tunjangan tetap) per bulan
  nama: string;        // nama / No. Staff untuk PDF (opsional)
  tidakTetap: number;  // tunjangan tidak tetap per bulan (untuk aturan 75%)
  pola: Pola;
  libur: number[];     // hari istirahat mingguan (0=Minggu .. 6=Sabtu)
  pendek: number;      // hari kerja terpendek (pola 6 hari)
  tutup: number;       // tanggal awal periode lembur (1 = bulan kalender)
};
export const SETELAN_AWAL: Setelan = { pokok: 0, tmk: 0, nama: "", tidakTetap: 0, pola: 5, libur: [0, 6], pendek: 6, tutup: 1 };
/** Baca setelan tersimpan, termasuk format lama ({ upah }) yang belum dipisah pokok/tunjangan. */
export function rapikanSetelan(x?: Partial<Setelan> & { upah?: number } | null): Setelan {
  const s = { ...SETELAN_AWAL, ...(x || {}) } as Setelan & { upah?: number };
  if (x && x.pokok === undefined && typeof x.upah === "number") s.pokok = x.upah;
  delete s.upah;
  return s;
}
export type Catatan = { j: number; l?: boolean; n?: string }; // jam, paksa libur/kerja, catatan
export type Jenis = "kerja" | "libur" | "pendek";

export function dasarUpah(s: Setelan) {
  const tetap = (s.pokok || 0) + (s.tmk || 0);
  const semua = tetap + (s.tidakTetap || 0);
  const pakai75 = s.tidakTetap > 0 && tetap < 0.75 * semua;
  return { dasar: pakai75 ? 0.75 * semua : tetap, pakai75 };
}
export const upahSejam = (s: Setelan) => dasarUpah(s).dasar / 173;

export function jenisHari(iso: string, s: Setelan, paksa?: boolean): { jenis: Jenis; ket: string; otomatis: boolean } {
  const d = dariIso(iso);
  const dow = d.getDay();
  const lib = LIBUR[iso];
  const mingguan = s.libur.includes(dow);
  const resmi = !!lib && !lib.cb;
  const auto = mingguan || resmi;
  const libur = paksa ?? auto;
  const otomatis = paksa === undefined || paksa === auto;
  if (!libur) return { jenis: "kerja", ket: lib?.cb ? "Hari kerja (cuti bersama)" : "Hari kerja", otomatis };
  if (s.pola === 6 && resmi && !mingguan && dow === s.pendek) return { jenis: "pendek", ket: "Libur resmi di hari kerja terpendek", otomatis };
  return { jenis: "libur", ket: resmi ? "Hari libur resmi" : mingguan ? "Hari istirahat mingguan" : "Hari libur", otomatis };
}

type Tingkat = { s: number; e: number; k: number };
export function tarif(jenis: Jenis, pola: Pola): Tingkat[] {
  if (jenis === "kerja") return [{ s: 0, e: 1, k: 1.5 }, { s: 1, e: 99, k: 2 }];
  if (jenis === "pendek") return [{ s: 0, e: 5, k: 2 }, { s: 5, e: 6, k: 3 }, { s: 6, e: 99, k: 4 }];
  return pola === 5
    ? [{ s: 0, e: 8, k: 2 }, { s: 8, e: 9, k: 3 }, { s: 9, e: 99, k: 4 }]
    : [{ s: 0, e: 7, k: 2 }, { s: 7, e: 8, k: 3 }, { s: 8, e: 99, k: 4 }];
}
export const batasJam = (jenis: Jenis, pola: Pola) => (jenis === "kerja" ? 4 : jenis === "pendek" ? 9 : pola === 5 ? 12 : 11);

const jamTeks = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
export function hitungHari(jam: number, jenis: Jenis, pola: Pola, sejam: number) {
  const baris: { label: string; jam: number; k: number; rp: number }[] = [];
  for (const t of tarif(jenis, pola)) {
    const porsi = Math.max(0, Math.min(jam, t.e) - t.s);
    if (porsi <= 0) continue;
    const a = t.s + 1, b = Math.ceil(t.s + porsi);
    baris.push({ label: b > a ? `Jam ke-${a}–${b}` : `Jam ke-${a}`, jam: porsi, k: t.k, rp: porsi * t.k * sejam });
  }
  const kali = baris.reduce((x, r) => x + r.jam * r.k, 0);
  return { baris, kali, rp: kali * sejam, lebih: jam > batasJam(jenis, pola) };
}
export { jamTeks };

export function periode(tahun: number, bulan: number, tutup: number) {
  // bulan 0..11. tutup=1 -> 1..akhir bulan; tutup=21 -> 21 bulan lalu .. 20 bulan ini
  if (tutup <= 1) return { a: isoD(new Date(tahun, bulan, 1)), b: isoD(new Date(tahun, bulan + 1, 0)) };
  return { a: isoD(new Date(tahun, bulan - 1, tutup)), b: isoD(new Date(tahun, bulan, tutup - 1)) };
}

export function senin(iso: string) {
  const d = dariIso(iso);
  const k = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - k);
  return isoD(d);
}

// ---------------- pesangon ----------------
export const TGL_UU27 = "2026-10-28";
export type Rezim = "uu27" | "pp35";
export const rezimDari = (tglPhk: string): Rezim => (tglPhk >= TGL_UU27 ? "uu27" : "pp35");
export const NAMA_REZIM: Record<Rezim, string> = { uu27: "UU No. 27 Tahun 2026", pp35: "PP No. 35 Tahun 2021" };

export function masaKerja(a: string, b: string) {
  const x = dariIso(a), y = dariIso(b);
  if (y < x) return null;
  let th = y.getFullYear() - x.getFullYear(), bl = y.getMonth() - x.getMonth(), hr = y.getDate() - x.getDate();
  if (hr < 0) { bl -= 1; hr += new Date(y.getFullYear(), y.getMonth(), 0).getDate(); }
  if (bl < 0) { th -= 1; bl += 12; }
  return { th, bl, hr, bulan: th * 12 + bl + hr / 30 };
}
export const teksMasa = (m: { th: number; bl: number; hr: number }) =>
  [m.th && `${m.th} tahun`, m.bl && `${m.bl} bulan`, (m.hr || (!m.th && !m.bl)) && `${m.hr} hari`].filter(Boolean).join(" ");

export const tabelUP = (th: number) => Math.min(9, Math.max(0, th) + 1);
export const tabelUPMK = (th: number) => (th < 3 ? 0 : th < 6 ? 2 : th < 9 ? 3 : th < 12 ? 4 : th < 15 ? 5 : th < 18 ? 6 : th < 21 ? 7 : th < 24 ? 8 : 10);

export type Alasan = { id: string; l: string; g: string; up: number; upmk: number; pisah?: boolean; pasal: string; cat?: string };
const G1 = "Kondisi perusahaan", G2 = "Kesalahan / pelanggaran", G3 = "Kondisi pekerja", G4 = "Atas kemauan pekerja";

export const ALASAN: Record<Rezim, Alasan[]> = {
  uu27: [
    { id: "merger-p", g: G1, l: "Merger/akuisisi — pekerja tidak bersedia melanjutkan", up: 1, upmk: 1, pasal: "Pasal 236 ayat (1)" },
    { id: "merger-u", g: G1, l: "Merger/akuisisi — pengusaha tidak bersedia menerima pekerja", up: 2, upmk: 1, pasal: "Pasal 236 ayat (2)" },
    { id: "tutup-rugi", g: G1, l: "Perusahaan tutup karena rugi 2 tahun berturut-turut", up: 1, upmk: 1, pasal: "Pasal 237" },
    { id: "tutup", g: G1, l: "Perusahaan tutup permanen (bukan karena rugi)", up: 1, upmk: 1.5, pasal: "Pasal 238" },
    { id: "kahar", g: G1, l: "Keadaan memaksa (force majeure)", up: 1, upmk: 1, pasal: "Pasal 239" },
    { id: "pkpu", g: G1, l: "Perusahaan PKPU atau pailit", up: 1, upmk: 1, pasal: "Pasal 240" },
    { id: "u-langgar", g: G2, l: "Pekerja minta PHK karena pengusaha melanggar (menganiaya, upah telat 3 bulan, dll.)", up: 2, upmk: 1, pasal: "Pasal 241 ayat (1)" },
    { id: "sp", g: G2, l: "Pekerja melanggar PK/PP/PKB setelah SP 1, 2, dan 3", up: 1, upmk: 1, pasal: "Pasal 244" },
    { id: "tahan", g: G2, l: "Ditahan pihak berwajib 6 bulan, tidak merugikan perusahaan", up: 0, upmk: 1, pasal: "Pasal 245 ayat (4)" },
    { id: "tahan-rugi", g: G2, l: "Ditahan pihak berwajib dan merugikan perusahaan", up: 0, upmk: 0, pisah: true, pasal: "Pasal 245 ayat (3)" },
    { id: "sakit", g: G3, l: "Sakit berkepanjangan / cacat akibat kecelakaan kerja (> 12 bulan)", up: 2, upmk: 2, pasal: "Pasal 246" },
    { id: "pensiun", g: G3, l: "Memasuki usia pensiun", up: 2, upmk: 1, pasal: "Pasal 247", cat: "Jika ikut program pensiun dari perusahaan, iuran pengusaha dapat diperhitungkan; kekurangannya tetap wajib dibayar (Pasal 248). JHT BPJS tetap utuh." },
    { id: "meninggal", g: G3, l: "Meninggal dunia (dibayar ke ahli waris)", up: 2, upmk: 1, pasal: "Pasal 249" },
    { id: "resign", g: G4, l: "Mengundurkan diri atas kemauan sendiri", up: 0, upmk: 0, pisah: true, pasal: "Pasal 242" },
    { id: "mangkir", g: G4, l: "Mangkir 5 hari kerja berturut-turut dan sudah dipanggil 2 kali", up: 0, upmk: 0, pisah: true, pasal: "Pasal 243" },
  ],
  pp35: [
    { id: "merger", g: G1, l: "Merger/pemisahan — pekerja atau pengusaha tidak bersedia melanjutkan", up: 1, upmk: 1, pasal: "Pasal 41" },
    { id: "akuisisi", g: G1, l: "Pengambilalihan perusahaan", up: 1, upmk: 1, pasal: "Pasal 42 ayat (1)" },
    { id: "akuisisi-syarat", g: G1, l: "Pengambilalihan dengan perubahan syarat kerja, pekerja tidak bersedia", up: 0.5, upmk: 1, pasal: "Pasal 42 ayat (2)" },
    { id: "efisiensi-rugi", g: G1, l: "Efisiensi karena perusahaan rugi", up: 0.5, upmk: 1, pasal: "Pasal 43 ayat (1)" },
    { id: "efisiensi", g: G1, l: "Efisiensi untuk mencegah kerugian", up: 1, upmk: 1, pasal: "Pasal 43 ayat (2)" },
    { id: "tutup-rugi", g: G1, l: "Perusahaan tutup karena rugi 2 tahun", up: 0.5, upmk: 1, pasal: "Pasal 44 ayat (1)" },
    { id: "tutup", g: G1, l: "Perusahaan tutup bukan karena rugi", up: 1, upmk: 1, pasal: "Pasal 44 ayat (2)" },
    { id: "kahar-tutup", g: G1, l: "Keadaan memaksa dan perusahaan tutup", up: 0.5, upmk: 1, pasal: "Pasal 45 ayat (1)" },
    { id: "kahar", g: G1, l: "Keadaan memaksa, perusahaan tidak tutup", up: 0.75, upmk: 1, pasal: "Pasal 45 ayat (2)" },
    { id: "pkpu-rugi", g: G1, l: "PKPU karena perusahaan rugi", up: 0.5, upmk: 1, pasal: "Pasal 46 ayat (1)" },
    { id: "pkpu", g: G1, l: "PKPU bukan karena rugi", up: 1, upmk: 1, pasal: "Pasal 46 ayat (2)" },
    { id: "pailit", g: G1, l: "Perusahaan pailit", up: 0.5, upmk: 1, pasal: "Pasal 47" },
    { id: "u-langgar", g: G2, l: "Pekerja minta PHK karena pengusaha melanggar", up: 1, upmk: 1, pasal: "Pasal 48" },
    { id: "sp", g: G2, l: "Pekerja melanggar PK/PP/PKB setelah SP 1, 2, dan 3", up: 0.5, upmk: 1, pasal: "Pasal 52 ayat (1)" },
    { id: "mendesak", g: G2, l: "Pelanggaran bersifat mendesak (diatur di PK/PP/PKB)", up: 0, upmk: 0, pisah: true, pasal: "Pasal 52 ayat (2)" },
    { id: "tahan", g: G2, l: "Ditahan pihak berwajib, tidak merugikan perusahaan", up: 0, upmk: 1, pasal: "Pasal 54" },
    { id: "tahan-rugi", g: G2, l: "Ditahan pihak berwajib dan merugikan perusahaan", up: 0, upmk: 0, pisah: true, pasal: "Pasal 54" },
    { id: "sakit", g: G3, l: "Sakit berkepanjangan / cacat akibat kecelakaan kerja (> 12 bulan)", up: 2, upmk: 1, pasal: "Pasal 55" },
    { id: "pensiun", g: G3, l: "Memasuki usia pensiun", up: 1.75, upmk: 1, pasal: "Pasal 56" },
    { id: "meninggal", g: G3, l: "Meninggal dunia (dibayar ke ahli waris)", up: 2, upmk: 1, pasal: "Pasal 57" },
    { id: "resign", g: G4, l: "Mengundurkan diri atas kemauan sendiri", up: 0, upmk: 0, pisah: true, pasal: "Pasal 50" },
    { id: "mangkir", g: G4, l: "Mangkir 5 hari kerja berturut-turut dan sudah dipanggil 2 kali", up: 0, upmk: 0, pisah: true, pasal: "Pasal 51" },
  ],
};
// padanan alasan saat tanggal PHK berpindah aturan
export const PADAN: Record<string, string> = {
  merger: "merger-p", akuisisi: "merger-p", "akuisisi-syarat": "merger-p", "efisiensi-rugi": "tutup-rugi", efisiensi: "tutup",
  "kahar-tutup": "kahar", "pkpu-rugi": "pkpu", pailit: "pkpu", mendesak: "sp",
  "merger-p": "merger", "merger-u": "merger",
};

export type Masukan = {
  masuk: string; phk: string; upah: number; alasan: string; pola: Pola;
  cuti: number; ongkos: number; lain: number; pisah: number | null;
};
export type Baris = { k: string; rumus: string; rp: number; dasar?: string };

export function hitungPesangon(m: Masukan) {
  const rezim = rezimDari(m.phk);
  const mk = masaKerja(m.masuk, m.phk);
  const L = ALASAN[rezim];
  const a = L.find((x) => x.id === m.alasan) || L.find((x) => x.id === PADAN[m.alasan]) || L[0];
  if (!mk) return { rezim, alasan: a, mk: null, baris: [] as Baris[], total: 0 };
  const u = m.upah || 0;
  const pasalTabel = rezim === "uu27" ? "Pasal 232" : "Pasal 40";
  const baris: Baris[] = [];
  const nUP = tabelUP(mk.th), nUPMK = tabelUPMK(mk.th);
  if (a.up > 0) baris.push({ k: "Uang pesangon", rumus: `${nUP} bulan × pengali ${kali(a.up)}`, rp: nUP * a.up * u, dasar: `${pasalTabel} ayat (2) jo. ${a.pasal}` });
  if (a.upmk > 0) baris.push({ k: "Uang penghargaan masa kerja", rumus: nUPMK ? `${nUPMK} bulan × pengali ${kali(a.upmk)}` : "masa kerja di bawah 3 tahun", rp: nUPMK * a.upmk * u, dasar: `${pasalTabel} ayat (3) jo. ${a.pasal}` });
  const sehari = u / (m.pola === 6 ? 25 : 21);
  if (m.cuti > 0) baris.push({ k: "Ganti cuti tahunan", rumus: `${jamTeks(m.cuti)} hari × ${rpTeks(sehari)}`, rp: m.cuti * sehari, dasar: `${pasalTabel} ayat (4)` });
  if (m.ongkos > 0) baris.push({ k: "Ongkos pulang", rumus: "ke tempat diterima kerja", rp: m.ongkos, dasar: `${pasalTabel} ayat (4)` });
  if (m.lain > 0) baris.push({ k: "Hak lain menurut PK/PP/PKB", rumus: "sesuai perjanjian", rp: m.lain, dasar: `${pasalTabel} ayat (4)` });
  if (a.pisah) {
    const ada = m.pisah != null && m.pisah > 0;
    baris.push({
      k: "Uang pisah",
      rumus: ada ? "sesuai PK/PP/PKB" : rezim === "uu27" ? "PKB tidak mengatur: paling sedikit 1 bulan upah" : "sesuai PK/PP/PKB (isi nominalnya)",
      rp: ada ? (m.pisah as number) : rezim === "uu27" ? u : 0,
      dasar: rezim === "uu27" ? "Pasal 233" : a.pasal,
    });
  }
  return { rezim, alasan: a, mk, baris, total: baris.reduce((x, b) => x + b.rp, 0), sehari };
}
const kali = (n: number) => String(n).replace(".", ",");
const rpTeks = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

// PKWT: uang kompensasi = masa kerja (bulan) / 12 × upah sebulan (PP 35/2021 Pasal 15–16, berlaku sampai PP baru)
export function kompensasiPkwt(a: string, b: string, upah: number) {
  const mk = masaKerja(a, b);
  if (!mk) return null;
  const bulan = Math.round(mk.bulan * 100) / 100;
  return { mk, bulan, rp: bulan >= 1 ? (bulan / 12) * upah : 0 };
}
