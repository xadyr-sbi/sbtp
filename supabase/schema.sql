-- =====================================================================
-- DASHBOARD SBTP-FSBI — Skema database Supabase
-- Cara pakai: Supabase > SQL Editor > New query > tempel SEMUA isi file
-- ini > klik RUN. Aman dijalankan ulang.
-- =====================================================================

-- ---------- 1. TABEL KARYAWAN ----------
create table if not exists public.karyawan (
  id             uuid primary key default gen_random_uuid(),
  nik            text unique,
  nama           text not null,
  bagian         text,
  jabatan        text,
  status_kerja   text,          -- mis. PKWTT / PKWT / Harian
  jenis_kelamin  text,          -- L / P
  tanggal_masuk  date,
  no_hp          text,
  anggota        boolean not null default false,  -- anggota serikat?
  data_lain      jsonb not null default '{}'::jsonb, -- kolom Excel lainnya
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------- 2. TABEL KTA (Kartu Tanda Anggota) ----------
create table if not exists public.kta (
  id              uuid primary key default gen_random_uuid(),
  nomor_kta       text unique not null,
  karyawan_id     uuid references public.karyawan(id) on delete set null,
  nama            text not null,
  nik             text,
  bagian          text,
  tanggal_terbit  date not null default current_date,
  berlaku_sampai  date,
  status          text not null default 'aktif' check (status in ('aktif','nonaktif')),
  created_at      timestamptz not null default now()
);

-- ---------- 3. TABEL KELUHAN ANGGOTA ----------
create table if not exists public.keluhan (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  nama        text,
  nik         text,
  bagian      text,
  no_hp       text,
  anonim      boolean not null default false,
  kategori    text not null default 'Lainnya',
  isi         text not null check (char_length(isi) between 5 and 5000),
  status      text not null default 'baru' check (status in ('baru','diproses','selesai')),
  tanggapan   text,
  updated_at  timestamptz not null default now()
);

-- ---------- 4. updated_at otomatis ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_karyawan_updated on public.karyawan;
create trigger trg_karyawan_updated before update on public.karyawan
  for each row execute function public.set_updated_at();

drop trigger if exists trg_keluhan_updated on public.keluhan;
create trigger trg_keluhan_updated before update on public.keluhan
  for each row execute function public.set_updated_at();

-- ---------- 5. KEAMANAN (Row Level Security) ----------
-- Prinsip: yang LOGIN = pengurus. Matikan pendaftaran umum di
-- Authentication > Sign In / Providers > "Allow new users to sign up" = OFF,
-- lalu buat akun pengurus lewat Authentication > Users > Add user.
alter table public.karyawan enable row level security;
alter table public.kta      enable row level security;
alter table public.keluhan  enable row level security;

-- Karyawan & KTA: hanya pengurus (login)
drop policy if exists "pengurus kelola karyawan" on public.karyawan;
create policy "pengurus kelola karyawan" on public.karyawan
  for all to authenticated using (true) with check (true);

drop policy if exists "pengurus kelola kta" on public.kta;
create policy "pengurus kelola kta" on public.kta
  for all to authenticated using (true) with check (true);

-- Keluhan: siapa saja boleh MENGIRIM, hanya pengurus yang boleh MEMBACA/MENGUBAH
drop policy if exists "siapa saja kirim keluhan" on public.keluhan;
create policy "siapa saja kirim keluhan" on public.keluhan
  for insert to anon, authenticated
  with check (status = 'baru' and tanggapan is null);

drop policy if exists "pengurus baca keluhan" on public.keluhan;
create policy "pengurus baca keluhan" on public.keluhan
  for select to authenticated using (true);

drop policy if exists "pengurus ubah keluhan" on public.keluhan;
create policy "pengurus ubah keluhan" on public.keluhan
  for update to authenticated using (true) with check (true);

drop policy if exists "pengurus hapus keluhan" on public.keluhan;
create policy "pengurus hapus keluhan" on public.keluhan
  for delete to authenticated using (true);

-- ---------- 6. RINGKASAN PUBLIK ----------
-- Hanya ANGKA (tanpa nama/NIK) supaya halaman Ringkasan aman dilihat umum.
create or replace function public.ringkasan_publik()
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'total_karyawan', (select count(*) from karyawan),
    'total_anggota',  (select count(*) from karyawan where anggota),
    'laki_laki',      (select count(*) from karyawan where upper(left(coalesce(jenis_kelamin,''),1)) = 'L'),
    'perempuan',      (select count(*) from karyawan where upper(left(coalesce(jenis_kelamin,''),1)) = 'P'),
    'kta_aktif',      (select count(*) from kta where status = 'aktif'),
    'keluhan_total',  (select count(*) from keluhan),
    'keluhan_baru',   (select count(*) from keluhan where status = 'baru'),
    'keluhan_proses', (select count(*) from keluhan where status = 'diproses'),
    'keluhan_selesai',(select count(*) from keluhan where status = 'selesai'),
    'per_bagian', coalesce((
      select json_agg(x order by x.jumlah desc) from (
        select coalesce(nullif(trim(bagian),''),'(Tanpa bagian)') as bagian,
               count(*) as jumlah,
               count(*) filter (where anggota) as anggota
        from karyawan group by 1
      ) x), '[]'::json),
    'per_status_kerja', coalesce((
      select json_agg(y order by y.jumlah desc) from (
        select coalesce(nullif(trim(status_kerja),''),'(Belum diisi)') as status,
               count(*) as jumlah
        from karyawan group by 1
      ) y), '[]'::json),
    'diperbarui', now()
  );
$$;

revoke all on function public.ringkasan_publik() from public;
grant execute on function public.ringkasan_publik() to anon, authenticated;
