-- =====================================================================
-- JALANKAN SEKALI SAJA (Supabase > SQL Editor > Run).
-- Isi: (1) fitur Berita, (2) mesin pembaruan database otomatis, supaya
-- pembaruan berikutnya cukup dari dashboard: Pengaturan > Perbarui database.
-- =====================================================================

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

-- (1) fitur berita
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
insert into public.migrasi(nama) values ('001_berita') on conflict do nothing;
