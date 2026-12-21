-- Opsional. Hanya jalankan di proyek uji yang sudah memiliki pengguna dan is_pengurus().
begin;
create table if not exists public.fsbi_hukum_ai (
 id uuid primary key default gen_random_uuid(),
 judul text not null check(char_length(trim(judul)) between 1 and 160),
 sumber text not null check(char_length(trim(sumber)) between 1 and 500),
 isi text not null check(char_length(trim(isi)) between 1 and 500000),
 akses text not null default 'pengurus' check(akses in ('pengurus','anggota','publik')),
 status text not null default 'draf' check(status in ('draf','terbit','arsip')),
 dibuat timestamptz default now() not null
);
alter table public.fsbi_hukum_ai enable row level security;
revoke all on public.fsbi_hukum_ai from public,anon,authenticated;
grant select on public.fsbi_hukum_ai to anon,authenticated;
grant insert,update on public.fsbi_hukum_ai to authenticated;
drop policy if exists hukum_baca on public.fsbi_hukum_ai;
create policy hukum_baca on public.fsbi_hukum_ai for select to anon,authenticated
using (status='terbit' and akses='publik');
drop policy if exists hukum_anggota on public.fsbi_hukum_ai;
create policy hukum_anggota on public.fsbi_hukum_ai for select to authenticated
using (status='terbit' and akses='anggota' and exists(select 1 from public.pengguna where user_id=auth.uid() and peran='anggota'));
drop policy if exists hukum_kelola on public.fsbi_hukum_ai;
create policy hukum_kelola on public.fsbi_hukum_ai for all to authenticated
using (public.is_pengurus()) with check(public.is_pengurus());
commit;
