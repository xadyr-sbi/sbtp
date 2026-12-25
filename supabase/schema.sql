-- =====================================================================
-- DASHBOARD SBTP-FSBI — skema database (Supabase)
-- Cara pakai: Supabase > SQL Editor > New query > tempel SEMUA isi file
-- ini > Run. Aman dijalankan ulang (tidak menghapus data).
-- =====================================================================

-- ---------- PERAN PENGGUNA ----------
-- Setiap akun login punya satu baris di sini: 'pengurus' atau 'anggota'.
create table if not exists public.pengguna (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  peran     text not null check (peran in ('pengurus','anggota')),
  no_staff  text,
  nama      text,
  created_at timestamptz not null default now()
);

create or replace function public.is_pengurus() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from pengguna where user_id = auth.uid() and peran = 'pengurus');
$$;

create or replace function public.my_no_staff() returns text
language sql stable security definer set search_path = public as $$
  select no_staff from pengguna where user_id = auth.uid() and peran = 'anggota';
$$;

create or replace function public.peran_saya() returns text
language sql stable security definer set search_path = public as $$
  select peran from pengguna where user_id = auth.uid();
$$;

-- ---------- KARYAWAN (dari Excel ALL EMPLOYEE) ----------
create table if not exists public.karyawan (
  no_staff  text primary key,
  nama      text not null,
  kpj       text,
  bpjs_tk_url text,
  dept      text,
  jk        text,
  kawin     text,
  serikat   boolean not null default false,
  iuran     integer not null default 0,
  lahir     date,
  nik       text,
  masuk     date,
  posisi    text,
  status    text,
  alamat    text,
  telp      text,
  hp        text,
  updated_at timestamptz not null default now()
);
create index if not exists karyawan_dept_idx on public.karyawan(dept);

create table if not exists public.foto (
  no_staff text primary key,
  data     text not null,            -- data:image/jpeg;base64,...
  updated_at timestamptz not null default now()
);

create table if not exists public.kta_cetak (
  no_staff text primary key,
  tgl      date not null default current_date
);

-- Kode aktivasi akun anggota (dibagikan pengurus)
create table if not exists public.aktivasi (
  no_staff  text primary key,
  kode      text not null,
  dibuat    timestamptz not null default now(),
  dipakai   timestamptz
);

-- ---------- KELUHAN ----------
create table if not exists public.keluhan (
  id        uuid primary key default gen_random_uuid(),
  nomor     text,
  tgl       date not null default current_date,
  kat       text not null default 'Lainnya',
  status    text not null default 'Baru',
  pic       text,
  judul     text not null,
  kro       text,
  tun       text,
  tl        text,          -- catatan internal pengurus
  info      text,          -- pesan untuk pelapor (terlihat oleh anggota)
  no_staff  text,
  nama      text,
  dept      text,
  posisi    text,
  serikat   text,
  telp      text,
  selesai   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists keluhan_no_idx on public.keluhan(no_staff);

-- Kotak masuk dari formulir (umum / anggota)
create table if not exists public.aduan (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id    uuid default auth.uid(),
  no_staff   text,
  data       jsonb not null,
  ditangani  boolean not null default false
);

-- ---------- ORGANISASI ----------
create table if not exists public.pengaturan (
  k text primary key,
  v jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.surat (
  id    uuid primary key default gen_random_uuid(),
  jenis text, no text, tgl date, lamp text, hal text, kpd text, isi text, tem text,
  created_at timestamptz not null default now()
);

create table if not exists public.iuran (
  tahun  integer not null,
  bulan  integer not null check (bulan between 0 and 11),
  harus  bigint,
  terima bigint,
  tgl    date,
  keluar bigint,
  ket    text,
  primary key (tahun, bulan)
);

-- Bacaan & laporan keuangan (dibaca semua orang)
create table if not exists public.bacaan (
  id        uuid primary key default gen_random_uuid(),
  kategori  text not null default 'bacaan' check (kategori in ('bacaan','keuangan')),
  judul     text not null,
  rin       text,
  isi       text,
  sampul    text,
  dibaca    bigint not null default 0,
  url       text,
  file_path text,
  file_name text,
  file_size bigint,
  file_type text,
  tgl       date not null default current_date,
  created_at timestamptz not null default now()
);

-- Broadcast WA (dikirim satu per satu dari HP pengurus)
create table if not exists public.broadcast (
  id         uuid primary key default gen_random_uuid(),
  pesan      text not null,
  sasaran    text,
  penerima   jsonb not null default '[]'::jsonb,  -- [{no,nama,wa}]
  terkirim   jsonb not null default '[]'::jsonb,  -- [no,...]
  created_at timestamptz not null default now()
);

-- ---------- updated_at otomatis ----------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists trg_keluhan_upd on public.keluhan;
create trigger trg_keluhan_upd before update on public.keluhan for each row execute function public.set_updated_at();

-- ---------- KEAMANAN (Row Level Security) ----------
alter table public.pengguna   enable row level security;
alter table public.karyawan   enable row level security;
alter table public.foto       enable row level security;
alter table public.kta_cetak  enable row level security;
alter table public.aktivasi   enable row level security;
alter table public.keluhan    enable row level security;
alter table public.aduan      enable row level security;
alter table public.pengaturan enable row level security;
alter table public.surat      enable row level security;
alter table public.iuran      enable row level security;
alter table public.bacaan     enable row level security;
alter table public.broadcast  enable row level security;

do $$
declare t text;
begin
  -- tabel yang hanya untuk pengurus
  foreach t in array array['kta_cetak','aktivasi','surat','iuran','broadcast'] loop
    execute format('drop policy if exists "pengurus penuh" on public.%I', t);
    execute format('create policy "pengurus penuh" on public.%I for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus())', t);
  end loop;
end $$;

-- pengguna: lihat diri sendiri; pengurus lihat & kelola semua
drop policy if exists "lihat diri" on public.pengguna;
create policy "lihat diri" on public.pengguna for select to authenticated using (user_id = auth.uid() or public.is_pengurus());
drop policy if exists "pengurus kelola" on public.pengguna;
create policy "pengurus kelola" on public.pengguna for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());

-- karyawan & foto: pengurus semua, anggota hanya miliknya
drop policy if exists "pengurus penuh" on public.karyawan;
create policy "pengurus penuh" on public.karyawan for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
drop policy if exists "anggota lihat diri" on public.karyawan;
create policy "anggota lihat diri" on public.karyawan for select to authenticated using (no_staff = public.my_no_staff());

drop policy if exists "pengurus penuh" on public.foto;
create policy "pengurus penuh" on public.foto for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
drop policy if exists "anggota lihat diri" on public.foto;
create policy "anggota lihat diri" on public.foto for select to authenticated using (no_staff = public.my_no_staff());
drop policy if exists "anggota simpan foto" on public.foto;
create policy "anggota simpan foto" on public.foto for insert to authenticated
  with check (no_staff = public.my_no_staff() and data like 'data:image/jpeg;base64,%' and length(data) <= 200000);
drop policy if exists "anggota ubah foto" on public.foto;
create policy "anggota ubah foto" on public.foto for update to authenticated
  using (no_staff = public.my_no_staff())
  with check (no_staff = public.my_no_staff() and data like 'data:image/jpeg;base64,%' and length(data) <= 200000);

-- keluhan: pengurus semua, anggota hanya keluhannya
drop policy if exists "pengurus penuh" on public.keluhan;
create policy "pengurus penuh" on public.keluhan for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
drop policy if exists "anggota lihat diri" on public.keluhan;
create policy "anggota lihat diri" on public.keluhan for select to authenticated using (no_staff = public.my_no_staff());

-- aduan: siapa saja boleh kirim; pengirim melihat miliknya; pengurus kelola
drop policy if exists "kirim aduan" on public.aduan;
create policy "kirim aduan" on public.aduan for insert to anon, authenticated with check (ditangani = false);
drop policy if exists "lihat aduan" on public.aduan;
create policy "lihat aduan" on public.aduan for select to authenticated using (public.is_pengurus() or user_id = auth.uid());
drop policy if exists "pengurus ubah aduan" on public.aduan;
create policy "pengurus ubah aduan" on public.aduan for update to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
drop policy if exists "pengurus hapus aduan" on public.aduan;
create policy "pengurus hapus aduan" on public.aduan for delete to authenticated using (public.is_pengurus());

-- pengaturan: 'org' & 'profil' boleh dibaca semua, sisanya pengurus
drop policy if exists "baca org" on public.pengaturan;
create policy "baca org" on public.pengaturan for select to anon, authenticated using (k in ('org','profil') or public.is_pengurus());
drop policy if exists "pengurus penuh" on public.pengaturan;
create policy "pengurus penuh" on public.pengaturan for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());

-- bacaan: umum dibaca semua orang; laporan keuangan hanya yang login; ditulis pengurus
alter table public.bacaan add column if not exists wadah text not null default 'baca';
drop policy if exists "baca semua" on public.bacaan;
create policy "baca semua" on public.bacaan for select to anon using (kategori <> 'keuangan');
drop policy if exists "baca login" on public.bacaan;
create policy "baca login" on public.bacaan for select to authenticated using (true);
drop policy if exists "pengurus penuh" on public.bacaan;
create policy "pengurus penuh" on public.bacaan for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());

-- ---------- RINGKASAN UMUM (hanya angka, tanpa data pribadi) ----------
create or replace function public.ringkasan_publik() returns json
language sql stable security definer set search_path = public as $$
  with a as (select * from karyawan where upper(coalesce(status,'')) = 'AKTIF')
  select json_build_object(
    'total',   (select count(*) from a),
    'ang',     (select count(*) from a where serikat),
    'non',     (select count(*) from a where not serikat),
    'ang_p',   (select count(*) from a where serikat and lower(jk) like 'p%'),
    'ang_l',   (select count(*) from a where serikat and lower(jk) like 'l%'),
    'non_p',   (select count(*) from a where not serikat and lower(jk) like 'p%'),
    'non_l',   (select count(*) from a where not serikat and lower(jk) like 'l%'),
    'kel_buka',(select count(*) from keluhan where status <> 'Selesai'),
    'kel_total',(select count(*) from keluhan),
    'per_dept', coalesce((select json_agg(x order by x.jml desc) from (
        select coalesce(nullif(dept,''),'(tanpa departemen)') as dept,
               count(*) as jml, count(*) filter (where serikat) as ang
        from a group by 1) x), '[]'::json),
    'tumbuh', coalesce((select json_agg(t order by t.bln) from (
        select to_char(date_trunc('month', masuk + interval '2 months'), 'YYYY-MM') as bln, count(*) as baru
        from a where serikat and masuk is not null and (masuk + interval '2 months') <= now()
        group by 1) t), '[]'::json),
    'diperbarui', (select max(updated_at) from karyawan)
  );
$$;
revoke all on function public.ringkasan_publik() from public;
grant execute on function public.ringkasan_publik() to anon, authenticated;

-- ---------- PENYIMPANAN FILE (bacaan & laporan keuangan) ----------
insert into storage.buckets (id, name, public) values ('baca','baca', true)
on conflict (id) do nothing;
drop policy if exists "baca publik" on storage.objects;
create policy "baca publik" on storage.objects for select to anon, authenticated using (bucket_id = 'baca');
drop policy if exists "pengurus unggah" on storage.objects;
create policy "pengurus unggah" on storage.objects for insert to authenticated with check (bucket_id = 'baca' and public.is_pengurus());
drop policy if exists "pengurus hapus" on storage.objects;
create policy "pengurus hapus" on storage.objects for delete to authenticated using (bucket_id = 'baca' and public.is_pengurus());
-- file laporan keuangan: wadah tertutup, hanya yang login
insert into storage.buckets (id, name, public) values ('keuangan','keuangan', false)
on conflict (id) do update set public = false;
drop policy if exists "keuangan login" on storage.objects;
create policy "keuangan login" on storage.objects for select to authenticated using (bucket_id = 'keuangan');
drop policy if exists "keuangan unggah" on storage.objects;
create policy "keuangan unggah" on storage.objects for insert to authenticated with check (bucket_id = 'keuangan' and public.is_pengurus());
drop policy if exists "keuangan hapus" on storage.objects;
create policy "keuangan hapus" on storage.objects for delete to authenticated using (bucket_id = 'keuangan' and public.is_pengurus());

-- =====================================================================
-- JADIKAN AKUN PENGURUS
-- 1) Authentication > Users > Add user > isi email & password pengurus
--    (centang Auto Confirm User).
-- 2) Ganti email di bawah, hapus tanda -- di depannya, lalu Run baris itu:
-- insert into public.pengguna (user_id, peran, nama)
--   select id, 'pengurus', 'Sunardi' from auth.users where email = 'GANTI@email.com'
--   on conflict (user_id) do update set peran = 'pengurus';
-- =====================================================================
-- =====================================================================
-- FITUR BERITA — jalankan sekali di Supabase > SQL Editor (aman diulang)
-- =====================================================================
create table if not exists public.berita (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique not null,
  judul      text not null,
  kategori   text not null default 'Kegiatan',
  ringkas    text,
  foto       text,                 -- link foto utama
  foto_ket   text,                 -- keterangan foto
  isi        jsonb not null default '[]'::jsonb,  -- blok: paragraf, subjudul, kutipan, foto
  penulis    text,
  utama      boolean not null default false,
  terbit     boolean not null default false,
  terbit_at  timestamptz,
  dibaca     integer not null default 0,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists berita_terbit_idx on public.berita(terbit, terbit_at desc);

drop trigger if exists trg_berita_upd on public.berita;
create trigger trg_berita_upd before update on public.berita for each row execute function public.set_updated_at();

alter table public.berita enable row level security;
drop policy if exists "baca berita terbit" on public.berita;
create policy "baca berita terbit" on public.berita for select to anon, authenticated using (terbit or public.is_pengurus());
drop policy if exists "pengurus penuh" on public.berita;
create policy "pengurus penuh" on public.berita for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());

-- hitung pembaca
create or replace function public.tambah_dibaca(bid uuid) returns void
language sql security definer set search_path = public as $$
  update berita set dibaca = dibaca + 1 where id = bid and terbit;
$$;
grant execute on function public.tambah_dibaca(uuid) to anon, authenticated;
-- (2) mesin pembaruan: hanya bisa dipanggil server dashboard (kunci rahasia)
create table if not exists public.migrasi (
  nama        text primary key,
  dijalankan  timestamptz not null default now()
);
alter table public.migrasi enable row level security;
drop policy if exists "pengurus lihat" on public.migrasi;
create policy "pengurus lihat" on public.migrasi for select to authenticated using (public.is_pengurus());

create or replace function public.jalankan_migrasi(nama text, perintah text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.migrasi m where m.nama = jalankan_migrasi.nama) then return; end if;
  execute perintah;
  insert into public.migrasi(nama) values (jalankan_migrasi.nama);
end $$;
revoke all on function public.jalankan_migrasi(text, text) from public, anon, authenticated;
grant execute on function public.jalankan_migrasi(text, text) to service_role;
insert into public.migrasi(nama) values ('001_berita') on conflict do nothing;
insert into public.migrasi(nama) values ('002_keuangan_login') on conflict do nothing;
insert into public.migrasi(nama) values ('003_foto_anggota') on conflict do nothing;

-- ========== 004: notifikasi & keamanan ==========
-- (1) Akun terdaftar = ada di tabel pengguna (anggota/pengurus). Akun daftar-sendiri tidak dihitung.
create or replace function public.terdaftar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pengguna where user_id = auth.uid());
$$;
drop policy if exists "baca login" on public.bacaan;
create policy "baca login" on public.bacaan for select to authenticated using (kategori <> 'keuangan' or public.terdaftar());
drop policy if exists "keuangan login" on storage.objects;
create policy "keuangan login" on storage.objects for select to authenticated using (bucket_id = 'keuangan' and public.terdaftar());

-- (2) Notifikasi: diisi otomatis oleh database
create table if not exists public.notifikasi (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  untuk text not null,        -- 'semua' | 'pengurus' | 'anggota:<no_staff>'
  jenis text not null,        -- berita | bacaan | keuangan | keluhan | aduan
  judul text not null,
  isi text,
  tautan text
);
create index if not exists notifikasi_waktu_idx on public.notifikasi (created_at desc);
alter table public.notifikasi enable row level security;
drop policy if exists "lihat notifikasi" on public.notifikasi;
create policy "lihat notifikasi" on public.notifikasi for select to authenticated using (
  (untuk = 'semua' and public.terdaftar())
  or (untuk = 'pengurus' and public.is_pengurus())
  or (untuk = 'anggota:' || coalesce(public.my_no_staff(), '~'))
);
grant select on public.notifikasi to authenticated;

create table if not exists public.notif_dibaca (
  user_id uuid primary key default auth.uid(),
  terakhir timestamptz not null default now()
);
alter table public.notif_dibaca enable row level security;
drop policy if exists "dibaca sendiri" on public.notif_dibaca;
create policy "dibaca sendiri" on public.notif_dibaca for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.notif_dibaca to authenticated;

create or replace function public.notif_tambah(p_untuk text, p_jenis text, p_judul text, p_isi text, p_tautan text) returns void
language sql security definer set search_path = public as $$
  insert into notifikasi(untuk, jenis, judul, isi, tautan) values (p_untuk, p_jenis, left(p_judul, 160), left(p_isi, 300), p_tautan);
  delete from notifikasi where created_at < now() - interval '120 days';
$$;
revoke execute on function public.notif_tambah(text, text, text, text, text) from public, anon, authenticated;

create or replace function public.notif_berita() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.terbit and (tg_op = 'INSERT' or not coalesce(old.terbit, false)) then
    perform notif_tambah('semua', 'berita', 'Berita baru', new.judul, '/berita/' || new.slug);
  end if;
  return new;
end $$;
drop trigger if exists notif_berita on public.berita;
create trigger notif_berita after insert or update on public.berita for each row execute function public.notif_berita();

create or replace function public.notif_bacaan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tgl < current_date - 7 then return new; end if;  -- data lama dari pemulihan cadangan: tanpa notifikasi
  if new.kategori = 'keuangan' then
    perform notif_tambah('semua', 'keuangan', 'Laporan keuangan baru', new.judul, '/bacaan?k=keuangan');
  else
    perform notif_tambah('semua', 'bacaan', 'Bacaan baru', new.judul, '/bacaan');
  end if;
  return new;
end $$;
drop trigger if exists notif_bacaan on public.bacaan;
create trigger notif_bacaan after insert on public.bacaan for each row execute function public.notif_bacaan();

create or replace function public.notif_keluhan() returns trigger
language plpgsql security definer set search_path = public as $$
declare ket text := coalesce(new.nomor || ' · ', '') || new.judul;
begin
  if coalesce(new.no_staff, '') = '' then return new; end if;
  if tg_op = 'INSERT' then
    if new.tgl >= current_date - 7 then
      perform notif_tambah('anggota:' || new.no_staff, 'keluhan', 'Keluhan Anda dicatat pengurus', ket, '/anggota#keluhan');
    end if;
  elsif new.status is distinct from old.status then
    perform notif_tambah('anggota:' || new.no_staff, 'keluhan', 'Status keluhan: ' || new.status, ket, '/anggota#keluhan');
  elsif coalesce(new.info, '') <> '' and new.info is distinct from old.info then
    perform notif_tambah('anggota:' || new.no_staff, 'keluhan', 'Pesan baru dari pengurus', coalesce(new.nomor || ' · ', '') || new.info, '/anggota#keluhan');
  end if;
  return new;
end $$;
drop trigger if exists notif_keluhan on public.keluhan;
create trigger notif_keluhan after insert or update on public.keluhan for each row execute function public.notif_keluhan();

create or replace function public.notif_aduan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform notif_tambah('pengurus', 'aduan', 'Keluhan baru masuk', coalesce(new.data->>'judul', new.data->>'nama', 'Lihat kotak masuk keluhan'), '/p/keluhan');
  return new;
end $$;
drop trigger if exists notif_aduan on public.aduan;
create trigger notif_aduan after insert on public.aduan for each row execute function public.notif_aduan();

-- (3) Catatan percobaan aktivasi (pembatas tebak-tebakan NIK). Hanya server yang bisa membaca/menulis.
create table if not exists public.percobaan (
  id bigserial primary key,
  kunci text not null,
  waktu timestamptz not null default now()
);
create index if not exists percobaan_kunci_idx on public.percobaan (kunci, waktu desc);
alter table public.percobaan enable row level security;
revoke insert, update, delete on public.notifikasi from anon, authenticated;
revoke all on public.percobaan from anon, authenticated;

insert into public.migrasi(nama) values ('004_notifikasi_keamanan') on conflict do nothing;
