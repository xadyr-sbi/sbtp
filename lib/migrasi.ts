// Daftar pembaruan database. Yang belum terpasang dijalankan dari
// dashboard (Pengaturan > Perbarui database) tanpa perlu membuka Supabase.
// Tambahkan entri baru di AKHIR daftar; jangan ubah entri yang sudah ada.
export const MIGRASI: { nama: string; ket: string; sql: string }[] = [
  // contoh: { nama: "002_contoh", ket: "Menambah kolom x", sql: "alter table public.berita add column if not exists x text;" },
];
