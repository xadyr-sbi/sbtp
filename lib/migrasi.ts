// Daftar pembaruan database. Yang belum terpasang dijalankan dari
// dashboard (Pengaturan > Perbarui database) tanpa perlu membuka Supabase.
// Tambahkan entri baru di AKHIR daftar; jangan ubah entri yang sudah ada.
export const MIGRASI: { nama: string; ket: string; sql: string }[] = [
  // contoh: { nama: "002_contoh", ket: "Menambah kolom x", sql: "alter table public.berita add column if not exists x text;" },
  {
    nama: "002_keuangan_login",
    ket: "Laporan keuangan hanya bisa dilihat yang login (daftar & file PDF dikunci)",
    sql: `
alter table public.bacaan add column if not exists wadah text not null default 'baca';
drop policy if exists "baca semua" on public.bacaan;
create policy "baca semua" on public.bacaan for select to anon using (kategori <> 'keuangan');
drop policy if exists "baca login" on public.bacaan;
create policy "baca login" on public.bacaan for select to authenticated using (true);
insert into storage.buckets (id, name, public) values ('keuangan', 'keuangan', false)
  on conflict (id) do update set public = false;
drop policy if exists "keuangan login" on storage.objects;
create policy "keuangan login" on storage.objects for select to authenticated using (bucket_id = 'keuangan');
drop policy if exists "keuangan unggah" on storage.objects;
create policy "keuangan unggah" on storage.objects for insert to authenticated with check (bucket_id = 'keuangan' and public.is_pengurus());
drop policy if exists "keuangan hapus" on storage.objects;
create policy "keuangan hapus" on storage.objects for delete to authenticated using (bucket_id = 'keuangan' and public.is_pengurus());
`,
  },
  {
    nama: "003_foto_anggota",
    ket: "Anggota yang login bisa mengunggah pas foto KTA miliknya sendiri",
    sql: `
drop policy if exists "anggota simpan foto" on public.foto;
create policy "anggota simpan foto" on public.foto for insert to authenticated
  with check (no_staff = public.my_no_staff() and data like 'data:image/jpeg;base64,%' and length(data) <= 200000);
drop policy if exists "anggota ubah foto" on public.foto;
create policy "anggota ubah foto" on public.foto for update to authenticated
  using (no_staff = public.my_no_staff())
  with check (no_staff = public.my_no_staff() and data like 'data:image/jpeg;base64,%' and length(data) <= 200000);
`,
  },
];
