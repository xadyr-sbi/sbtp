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
  {
    nama: "004_notifikasi_keamanan",
    ket: "Lonceng notifikasi otomatis, laporan keuangan hanya untuk akun terdaftar, pembatas percobaan aktivasi",
    sql: `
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
`,
  },
  {
    nama: "005_grup_whatsapp",
    ket: "Tombol gabung grup WhatsApp anggota (tiap anggota 1 grup, link hanya untuk yang login)",
    sql: `
-- (1) Daftar 6 grup WhatsApp (diisi pengurus). Link hanya bisa dibaca anggota terdaftar.
create table if not exists public.grup_wa (
  no int primary key check (no between 1 and 6),
  nama text,
  link text,
  updated_at timestamptz not null default now()
);
insert into public.grup_wa(no) select g from generate_series(1, 6) g on conflict (no) do nothing;
alter table public.grup_wa enable row level security;
drop policy if exists "grup lihat" on public.grup_wa;
create policy "grup lihat" on public.grup_wa for select to authenticated using (public.terdaftar());
drop policy if exists "grup kelola" on public.grup_wa;
create policy "grup kelola" on public.grup_wa for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
grant select, insert, update on public.grup_wa to authenticated;

-- (2) Grup tiap anggota (pilihan sendiri). Anggota baca/tulis miliknya; pengurus lihat semua.
create table if not exists public.anggota_grup (
  no_staff text primary key,
  grup int not null check (grup between 1 and 6),
  status text not null default 'belum',
  updated_at timestamptz not null default now()
);
alter table public.anggota_grup enable row level security;
drop policy if exists "grup saya lihat" on public.anggota_grup;
create policy "grup saya lihat" on public.anggota_grup for select to authenticated using (no_staff = public.my_no_staff() or public.is_pengurus());
drop policy if exists "grup saya simpan" on public.anggota_grup;
create policy "grup saya simpan" on public.anggota_grup for insert to authenticated with check (no_staff = public.my_no_staff());
drop policy if exists "grup saya ubah" on public.anggota_grup;
create policy "grup saya ubah" on public.anggota_grup for update to authenticated using (no_staff = public.my_no_staff()) with check (no_staff = public.my_no_staff());
grant select, insert, update on public.anggota_grup to authenticated;
`,
  },
  {
    nama: "006_grup_otomatis_adil",
    ket: "Pembagian grup otomatis & adil: anggota baru masuk ke grup yang paling sedikit isinya (seri = acak)",
    sql: `
create or replace function public.gabung_grup_otomatis() returns int
language plpgsql security definer set search_path = public as $$
declare ns text; g int;
begin
  ns := my_no_staff();
  if ns is null then raise exception 'bukan anggota'; end if;
  select grup into g from anggota_grup where no_staff = ns;   -- sudah punya? kembalikan yang ada
  if g is not null then return g; end if;
  select gw.no into g
    from grup_wa gw
    left join (select grup, count(*) c from anggota_grup group by grup) a on a.grup = gw.no
    where coalesce(gw.link, '') <> ''
    order by coalesce(a.c, 0) asc, random()
    limit 1;                                                   -- grup paling sedikit; seri = acak
  if g is null then raise exception 'belum ada grup'; end if;
  insert into anggota_grup(no_staff, grup, status) values (ns, g, 'belum') on conflict (no_staff) do nothing;
  select grup into g from anggota_grup where no_staff = ns;
  return g;
end $$;
revoke execute on function public.gabung_grup_otomatis() from public, anon;
grant execute on function public.gabung_grup_otomatis() to authenticated;
`,
  },
  {
    nama: "007_grafik_pertumbuhan",
    ket: "Grafik pertumbuhan anggota di halaman depan (hanya angka per bulan, tanpa data pribadi)",
    sql: `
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
grant execute on function public.ringkasan_publik() to anon, authenticated;
`,
  },
  {
    nama: "008_kepadatan_login",
    ket: "Kepadatan per departemen hanya untuk yang login (angka per departemen disembunyikan dari publik)",
    sql: `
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
    'per_dept', case when public.terdaftar() then coalesce((select json_agg(x order by x.jml desc) from (
        select coalesce(nullif(dept,''),'(tanpa departemen)') as dept,
               count(*) as jml, count(*) filter (where serikat) as ang
        from a group by 1) x), '[]'::json) else '[]'::json end,
    'tumbuh', coalesce((select json_agg(t order by t.bln) from (
        select to_char(date_trunc('month', masuk + interval '2 months'), 'YYYY-MM') as bln, count(*) as baru
        from a where serikat and masuk is not null and (masuk + interval '2 months') <= now()
        group by 1) t), '[]'::json),
    'diperbarui', (select max(updated_at) from karyawan)
  );
$$;
grant execute on function public.ringkasan_publik() to anon, authenticated;
`,
  },
  {
    nama: "009_bacaan_khusus",
    ket: "Opsi 'khusus anggota' pada bacaan (mis. PKB): hanya tampil untuk yang login",
    sql: `
alter table public.bacaan add column if not exists khusus boolean not null default false;
drop policy if exists "baca semua" on public.bacaan;
create policy "baca semua" on public.bacaan for select to anon
  using (kategori <> 'keuangan' and not coalesce(khusus, false));
drop policy if exists "baca login" on public.bacaan;
create policy "baca login" on public.bacaan for select to authenticated
  using ((kategori <> 'keuangan' and not coalesce(khusus, false)) or public.terdaftar());
`,
  },
  {
    nama: "010_keluhan_tiga_status",
    ket: "Angka keluhan di halaman depan dibagi 3: Keluhan (baru), Diproses, Selesai",
    sql: `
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
    'kel_baru',(select count(*) from keluhan where status = 'Baru'),
    'kel_proses',(select count(*) from keluhan where status <> 'Baru' and status <> 'Selesai'),
    'kel_selesai',(select count(*) from keluhan where status = 'Selesai'),
    'per_dept', case when public.terdaftar() then coalesce((select json_agg(x order by x.jml desc) from (
        select coalesce(nullif(dept,''),'(tanpa departemen)') as dept,
               count(*) as jml, count(*) filter (where serikat) as ang
        from a group by 1) x), '[]'::json) else '[]'::json end,
    'tumbuh', coalesce((select json_agg(t order by t.bln) from (
        select to_char(date_trunc('month', masuk + interval '2 months'), 'YYYY-MM') as bln, count(*) as baru
        from a where serikat and masuk is not null and (masuk + interval '2 months') <= now()
        group by 1) t), '[]'::json),
    'diperbarui', (select max(updated_at) from karyawan)
  );
$$;
grant execute on function public.ringkasan_publik() to anon, authenticated;
`,
  },
  {
    nama: "011_keluhan_chat",
    ket: "Balasan dua arah (chat) antara pengurus dan pelapor pada tiap keluhan; pelapor tanpa nama tetap bisa memantau lewat akunnya",
    sql: `
-- penghubung rahasia: menautkan keluhan ke akun pengirim (dipakai utk kiriman tanpa nama; nama tetap disembunyikan dari pengurus)
alter table public.keluhan add column if not exists user_id uuid;

-- anggota bisa melihat keluhannya sendiri, termasuk yang dikirim tanpa nama (lewat user_id)
drop policy if exists "anggota lihat diri" on public.keluhan;
create policy "anggota lihat diri" on public.keluhan for select to authenticated
  using (no_staff = public.my_no_staff() or user_id = auth.uid());

-- tabel percakapan keluhan
create table if not exists public.keluhan_chat (
  id uuid primary key default gen_random_uuid(),
  keluhan_id uuid not null references public.keluhan(id) on delete cascade,
  dari text not null check (dari in ('pengurus','anggota')),
  teks text not null,
  created_at timestamptz not null default now()
);
create index if not exists keluhan_chat_kid on public.keluhan_chat(keluhan_id, created_at);
alter table public.keluhan_chat enable row level security;

drop policy if exists "chat pengurus" on public.keluhan_chat;
create policy "chat pengurus" on public.keluhan_chat for all to authenticated
  using (public.is_pengurus()) with check (public.is_pengurus() and dari = 'pengurus');

drop policy if exists "chat pelapor baca" on public.keluhan_chat;
create policy "chat pelapor baca" on public.keluhan_chat for select to authenticated
  using (exists (select 1 from public.keluhan k where k.id = keluhan_id
    and (k.no_staff = public.my_no_staff() or k.user_id = auth.uid())));

drop policy if exists "chat pelapor kirim" on public.keluhan_chat;
create policy "chat pelapor kirim" on public.keluhan_chat for insert to authenticated
  with check (dari = 'anggota' and exists (select 1 from public.keluhan k where k.id = keluhan_id
    and (k.no_staff = public.my_no_staff() or k.user_id = auth.uid())));

grant select, insert on public.keluhan_chat to authenticated;

-- notifikasi balasan chat (ke pelapor bila dari pengurus; ke pengurus bila dari pelapor)
create or replace function public.notif_keluhan_chat() returns trigger
language plpgsql security definer set search_path = public as $$
declare k public.keluhan; target text;
begin
  select * into k from keluhan where id = new.keluhan_id;
  if new.dari = 'pengurus' then
    target := coalesce(nullif(k.no_staff, ''), (select no_staff from pengguna where user_id = k.user_id));
    if target is not null then
      perform notif_tambah('anggota:' || target, 'keluhan', 'Balasan pengurus', coalesce(k.nomor || ' · ', '') || left(new.teks, 120), '/anggota#keluhan');
    end if;
  else
    perform notif_tambah('pengurus', 'keluhan', 'Balasan pelapor', coalesce(k.nomor || ' · ', '') || left(new.teks, 120), '/p/keluhan?buka=' || k.id::text);
  end if;
  return new;
end $$;
drop trigger if exists notif_keluhan_chat on public.keluhan_chat;
create trigger notif_keluhan_chat after insert on public.keluhan_chat for each row execute function public.notif_keluhan_chat();

-- status keluhan juga menjangkau pelapor tanpa nama (lewat user_id -> pengguna)
create or replace function public.notif_keluhan() returns trigger
language plpgsql security definer set search_path = public as $$
declare ket text := coalesce(new.nomor || ' · ', '') || new.judul;
        target text := coalesce(nullif(new.no_staff, ''), (select no_staff from pengguna where user_id = new.user_id));
begin
  if coalesce(target, '') = '' then return new; end if;
  if tg_op = 'INSERT' then
    if new.tgl >= current_date - 7 then
      perform notif_tambah('anggota:' || target, 'keluhan', 'Keluhan Anda dicatat pengurus', ket, '/anggota#keluhan');
    end if;
  elsif new.status is distinct from old.status then
    perform notif_tambah('anggota:' || target, 'keluhan', 'Status keluhan: ' || new.status, ket, '/anggota#keluhan');
  elsif coalesce(new.info, '') <> '' and new.info is distinct from old.info then
    perform notif_tambah('anggota:' || target, 'keluhan', 'Pesan baru dari pengurus', coalesce(new.nomor || ' · ', '') || new.info, '/anggota#keluhan');
  end if;
  return new;
end $$;
`,
  },
  {
    nama: "012_langganan_push",
    ket: "Tabel langganan notifikasi web (web push) agar pemberitahuan muncul di HP",
    sql: `
create table if not exists public.langganan_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  no_staff text,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  dibuat timestamptz not null default now()
);
create index if not exists langganan_push_no on public.langganan_push(no_staff);
alter table public.langganan_push enable row level security;
drop policy if exists "push diri" on public.langganan_push;
create policy "push diri" on public.langganan_push for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (no_staff is null or no_staff = public.my_no_staff()));
grant select, insert, update, delete on public.langganan_push to authenticated;
`,
  },
  {
    nama: "013_aduan_auto_keluhan",
    ket: "Keluhan dari formulir langsung masuk sebagai keluhan \"Baru\" (tanpa perlu dijadikan keluhan manual); aduan ditautkan ke akun pengirim agar anggota bisa melihat keluhannya sendiri",
    sql: `
-- tautkan aduan ke akun pengirim (agar anggota melihat keluhannya sendiri, termasuk tanpa nama)
alter table public.aduan add column if not exists user_id uuid default auth.uid();
alter table public.aduan alter column user_id set default auth.uid();

-- formulir keluhan -> otomatis menjadi keluhan "Baru"
create or replace function public.aduan_ke_keluhan() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb;
  d jsonb := coalesce(new.data, '{}'::jsonb);
  k record;
  kode text; ketua text;
  ts timestamptz := coalesce(new.created_at, now());
  y text := to_char(ts at time zone 'Asia/Jakarta', 'YYYY');
  m int := extract(month from (ts at time zone 'Asia/Jakarta'))::int;
  rom text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  urut int; nomor text;
  v_no text := nullif(coalesce(d->>'no', new.no_staff), '');
begin
  select v into o from pengaturan where k = 'org';
  kode := regexp_replace(coalesce(o->>'kode',''), '^ex/', '');
  ketua := coalesce(o->>'ketua','');
  select count(*) + 1 into urut from keluhan where tgl >= (y || '-01-01') and tgl <= (y || '-12-31');
  nomor := 'KEL-' || lpad(urut::text, 3, '0') || '/' || kode || '/' || rom[m] || '/' || y;
  select * into k from karyawan where no_staff = v_no limit 1;

  insert into keluhan (tgl, kat, status, pic, judul, kro, tun, nomor, no_staff, nama, dept, posisi, serikat, telp, user_id)
  values (
    to_char(ts at time zone 'Asia/Jakarta', 'YYYY-MM-DD'),
    coalesce(nullif(d->>'kat',''), 'Lainnya'),
    'Baru', ketua,
    coalesce(nullif(d->>'judul',''), '(tanpa judul)'),
    coalesce(d->>'kro',''), coalesce(d->>'tun',''),
    nomor,
    coalesce(k.no_staff, v_no),
    coalesce(k.nama, nullif(d->>'nama',''), '(tanpa nama)'),
    coalesce(k.dept, d->>'dept', ''),
    k.posisi,
    case when k.no_staff is not null then (case when k.serikat then 'ANGGOTA' else 'NON ANGGOTA' end) else '' end,
    coalesce(nullif(d->>'wa',''), k.telp, k.hp),
    new.user_id
  );

  update aduan set ditangani = true where id = new.id;
  return null;
end $$;

drop trigger if exists aduan_ke_keluhan on public.aduan;
create trigger aduan_ke_keluhan after insert on public.aduan
  for each row execute function public.aduan_ke_keluhan();
`,
  },
  {
    nama: "014_aduan_auto_keluhan_aman",
    ket: "Perbaikan trigger auto-jadi-keluhan: hitung di dalam body (bukan DECLARE) dan bungkus dengan penanganan error agar pengiriman keluhan tidak pernah gagal; bila konversi gagal, aduan tetap di kotak masuk utk diproses manual",
    sql: `
create or replace function public.aduan_ke_keluhan() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb; d jsonb; k record;
  kode text; ketua text;
  ts timestamptz; y text; m int;
  rom text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  urut int; nomor text; v_no text;
begin
  d := coalesce(new.data, '{}'::jsonb);
  ts := coalesce(new.created_at, now());
  y := to_char(ts at time zone 'Asia/Jakarta', 'YYYY');
  m := extract(month from (ts at time zone 'Asia/Jakarta'))::int;
  v_no := nullif(coalesce(d->>'no', new.no_staff), '');

  begin
    select v into o from pengaturan where k = 'org';
    kode := regexp_replace(coalesce(o->>'kode',''), '^ex/', '');
    ketua := coalesce(o->>'ketua','');
    select count(*) + 1 into urut from keluhan where tgl >= (y || '-01-01')::date and tgl <= (y || '-12-31')::date;
    nomor := 'KEL-' || lpad(urut::text, 3, '0') || '/' || kode || '/' || rom[m] || '/' || y;
    select * into k from karyawan where no_staff = v_no limit 1;

    insert into keluhan (tgl, kat, status, pic, judul, kro, tun, nomor, no_staff, nama, dept, posisi, serikat, telp, user_id)
    values (
      (ts at time zone 'Asia/Jakarta')::date,
      coalesce(nullif(d->>'kat',''), 'Lainnya'),
      'Baru', ketua,
      coalesce(nullif(d->>'judul',''), '(tanpa judul)'),
      coalesce(d->>'kro',''), coalesce(d->>'tun',''),
      nomor,
      coalesce(k.no_staff, v_no),
      coalesce(k.nama, nullif(d->>'nama',''), '(tanpa nama)'),
      coalesce(k.dept, d->>'dept', ''),
      k.posisi,
      case when k.no_staff is not null then (case when k.serikat then 'ANGGOTA' else 'NON ANGGOTA' end) else '' end,
      coalesce(nullif(d->>'wa',''), k.telp, k.hp),
      new.user_id
    );

    update aduan set ditangani = true where id = new.id;
  exception when others then
    -- konversi gagal: biarkan aduan tetap di kotak masuk untuk dijadikan keluhan manual
    null;
  end;

  return null;
end $$;

drop trigger if exists aduan_ke_keluhan on public.aduan;
create trigger aduan_ke_keluhan after insert on public.aduan
  for each row execute function public.aduan_ke_keluhan();
`,
  },
  {
    nama: "015_umkm",
    ket: "Lapak UMKM anggota: tabel jualan & komentar, bucket foto, aturan maksimal 2 jualan per anggota",
    sql: `
-- Jualan UMKM anggota
create table if not exists public.umkm (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  no_staff text,
  penjual text,
  dept text,
  judul text not null,
  deskripsi text,
  harga integer,
  wa text,
  foto1 text,
  foto2 text,
  created_at timestamptz not null default now()
);
create index if not exists umkm_user_idx on public.umkm(user_id);
alter table public.umkm enable row level security;
drop policy if exists "umkm lihat" on public.umkm;
create policy "umkm lihat" on public.umkm for select to authenticated using (true);
drop policy if exists "umkm pasang" on public.umkm;
create policy "umkm pasang" on public.umkm for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "umkm ubah" on public.umkm;
create policy "umkm ubah" on public.umkm for update to authenticated using (user_id = auth.uid() or public.is_pengurus()) with check (user_id = auth.uid() or public.is_pengurus());
drop policy if exists "umkm hapus" on public.umkm;
create policy "umkm hapus" on public.umkm for delete to authenticated using (user_id = auth.uid() or public.is_pengurus());
grant select, insert, update, delete on public.umkm to authenticated;

-- Komentar jualan
create table if not exists public.umkm_komentar (
  id uuid primary key default gen_random_uuid(),
  umkm_id uuid not null references public.umkm(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  nama text,
  teks text not null,
  created_at timestamptz not null default now()
);
create index if not exists umkm_kom_idx on public.umkm_komentar(umkm_id, created_at);
alter table public.umkm_komentar enable row level security;
drop policy if exists "kom lihat" on public.umkm_komentar;
create policy "kom lihat" on public.umkm_komentar for select to authenticated using (true);
drop policy if exists "kom kirim" on public.umkm_komentar;
create policy "kom kirim" on public.umkm_komentar for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "kom hapus" on public.umkm_komentar;
create policy "kom hapus" on public.umkm_komentar for delete to authenticated using (user_id = auth.uid() or public.is_pengurus());
grant select, insert, delete on public.umkm_komentar to authenticated;

-- Maksimal 2 jualan per anggota
create or replace function public.umkm_batas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from umkm where user_id = new.user_id) >= 2 then
    raise exception 'Maksimal 2 jualan per anggota. Hapus salah satu dulu.';
  end if;
  return new;
end $$;
drop trigger if exists umkm_batas on public.umkm;
create trigger umkm_batas before insert on public.umkm for each row execute function public.umkm_batas();

-- Bucket foto UMKM (publik baca; anggota unggah/hapus)
insert into storage.buckets (id, name, public) values ('umkm','umkm',true) on conflict (id) do nothing;
drop policy if exists "umkm foto baca" on storage.objects;
create policy "umkm foto baca" on storage.objects for select using (bucket_id = 'umkm');
drop policy if exists "umkm foto unggah" on storage.objects;
create policy "umkm foto unggah" on storage.objects for insert to authenticated with check (bucket_id = 'umkm');
drop policy if exists "umkm foto hapus" on storage.objects;
create policy "umkm foto hapus" on storage.objects for delete to authenticated using (bucket_id = 'umkm');
`,
  },
  {
    nama: "016_umkm_dilihat",
    ket: "Hitungan 'dilihat' untuk tiap jualan UMKM (bertambah saat foto diklik)",
    sql: `
alter table public.umkm add column if not exists dilihat integer not null default 0;
create or replace function public.umkm_dilihat(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.umkm set dilihat = dilihat + 1 where id = p_id;
$$;
revoke execute on function public.umkm_dilihat(uuid) from public, anon;
grant execute on function public.umkm_dilihat(uuid) to authenticated;
`,
  },
  {
    nama: "017_reset_kode",
    ket: "Reset kata sandi mandiri anggota: tabel kode verifikasi (kirim ke email), hanya server yang bisa mengaksesnya",
    sql: `
create table if not exists public.reset_kode (
  no_staff text primary key,
  email text not null,
  kode_hash text not null,
  kadaluarsa timestamptz not null,
  salah int not null default 0,
  dibuat timestamptz not null default now()
);
alter table public.reset_kode enable row level security;
revoke all on public.reset_kode from anon, authenticated;
`,
  },
  {
    nama: "018_kuis",
    ket: "Kuis Lomba: tabel kuis, soal (jawaban tersembunyi dari anggota), dan skor/papan peringkat",
    sql: `
create table if not exists public.kuis (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  waktu_soal int not null default 20,
  aktif_sampai timestamptz,
  hadiah1 text, hadiah2 text, hadiah3 text,
  aktif boolean not null default true,
  dibuat timestamptz not null default now()
);
alter table public.kuis enable row level security;
drop policy if exists "kuis lihat" on public.kuis;
create policy "kuis lihat" on public.kuis for select to authenticated using (true);
drop policy if exists "kuis kelola" on public.kuis;
create policy "kuis kelola" on public.kuis for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
grant select, insert, update, delete on public.kuis to authenticated;

create table if not exists public.kuis_soal (
  id uuid primary key default gen_random_uuid(),
  kuis_id uuid not null references public.kuis(id) on delete cascade,
  urutan int not null default 0,
  pertanyaan text not null,
  opsi jsonb not null,
  jawaban int not null
);
create index if not exists kuis_soal_idx on public.kuis_soal(kuis_id, urutan);
alter table public.kuis_soal enable row level security;
-- berisi kunci jawaban: hanya pengurus boleh akses langsung; anggota dilayani lewat server (API)
drop policy if exists "soal pengurus" on public.kuis_soal;
create policy "soal pengurus" on public.kuis_soal for all to authenticated using (public.is_pengurus()) with check (public.is_pengurus());
grant select, insert, update, delete on public.kuis_soal to authenticated;

create table if not exists public.kuis_skor (
  id uuid primary key default gen_random_uuid(),
  kuis_id uuid not null references public.kuis(id) on delete cascade,
  user_id uuid not null,
  no_staff text,
  nama text,
  poin int not null default 0,
  benar int not null default 0,
  selesai_at timestamptz not null default now(),
  unique (kuis_id, user_id)
);
create index if not exists kuis_skor_idx on public.kuis_skor(kuis_id, poin desc);
alter table public.kuis_skor enable row level security;
-- papan peringkat: semua yang login bisa lihat; penulisan hanya lewat server
drop policy if exists "skor lihat" on public.kuis_skor;
create policy "skor lihat" on public.kuis_skor for select to authenticated using (true);
drop policy if exists "skor pengurus" on public.kuis_skor;
create policy "skor pengurus" on public.kuis_skor for delete to authenticated using (public.is_pengurus());
grant select, delete on public.kuis_skor to authenticated;
`,
  },
  {
    nama: "019_kuis_mulai",
    ket: "Kuis Lomba: jadwal mulai (kolom mulai) untuk hitung mundur & notifikasi di beranda",
    sql: `
alter table public.kuis add column if not exists mulai timestamptz;
`,
  },
  {
    nama: "020_kuis_publik",
    ket: "Kuis Lomba: izinkan tamu (belum login) membaca info kuis (judul & jadwal) untuk notifikasi beranda — soal & jawaban tetap tertutup",
    sql: `
drop policy if exists "kuis lihat" on public.kuis;
create policy "kuis lihat" on public.kuis for select to anon, authenticated using (true);
grant select on public.kuis to anon;
`,
  },
  {
    nama: "021_akun_aktif",
    ket: "Keanggotaan: fungsi akun_aktif() — anggota hanya boleh masuk bila status kerja AKTIF dan tercatat anggota serikat; pengurus selalu boleh",
    sql: `
create or replace function public.akun_aktif() returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.peran_saya() = 'pengurus' then true
    else exists (
      select 1 from karyawan k
      where k.no_staff = public.my_no_staff()
        and k.serikat
        and upper(coalesce(k.status, '')) = 'AKTIF'
    )
  end;
$$;
grant execute on function public.akun_aktif() to authenticated;
`,
  },
  {
    nama: "022_pengumuman_publik",
    ket: "Pengumuman berjalan: izinkan tamu (belum login) membaca pengaturan 'pengumuman' agar tulisan berjalan tampil di beranda untuk semua",
    sql: `
drop policy if exists "baca org" on public.pengaturan;
create policy "baca org" on public.pengaturan for select to anon, authenticated using (k in ('org','profil','pengumuman') or public.is_pengurus());
`,
  },
  {
    nama: "023_kuis_nilai_mode",
    ket: "Kuis Lomba: mode penilaian per-kuis. Kuis lama tetap 'cepat' (poin=benar+kecepatan). Kuis baru default 'benar' (urut jumlah benar dulu, kecepatan jadi pemecah seri)",
    sql: `
alter table public.kuis add column if not exists nilai_mode text;
update public.kuis set nilai_mode = 'cepat' where nilai_mode is null;
alter table public.kuis alter column nilai_mode set default 'benar';
`,
  },
  {
    nama: "024_game_skor",
    ket: "Game Blok: tabel skor tertinggi tiap anggota untuk papan peringkat antar anggota (nama pemain + skor)",
    sql: `
create table if not exists public.game_skor (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  no_staff text,
  nama text not null default 'Anggota',
  skor int not null default 0,
  diperbarui timestamptz not null default now()
);
alter table public.game_skor enable row level security;
drop policy if exists "baca game_skor" on public.game_skor;
create policy "baca game_skor" on public.game_skor for select to authenticated using (true);
`,
  },
  {
    nama: "025_berita_pengumuman_anggota",
    ket: "Berita kategori 'Pengumuman' hanya untuk anggota yang login. Tamu (belum login) tidak bisa membacanya sama sekali (aman di server, tidak bocor ke Google)",
    sql: `
alter table public.berita enable row level security;

-- anggota login boleh baca berita terbit (termasuk Pengumuman); pengurus baca semua termasuk draf
drop policy if exists "berita baca login" on public.berita;
create policy "berita baca login" on public.berita for select to authenticated
  using (terbit = true or public.is_pengurus());

-- tamu (anon) boleh baca berita terbit (jaga-jaga bila belum ada kebijakan anon)
drop policy if exists "berita baca anon" on public.berita;
create policy "berita baca anon" on public.berita for select to anon
  using (terbit = true);

-- pengurus tetap bisa mengelola berita (jaga-jaga bila RLS sebelumnya mati)
drop policy if exists "berita kelola pengurus" on public.berita;
create policy "berita kelola pengurus" on public.berita for all to authenticated
  using (public.is_pengurus()) with check (public.is_pengurus());

-- KUNCI: tamu (anon) tidak pernah bisa membaca kategori 'Pengumuman'
drop policy if exists "pengumuman khusus anggota" on public.berita;
create policy "pengumuman khusus anggota" on public.berita
  as restrictive for select to anon
  using (kategori is distinct from 'Pengumuman');
`,
  },
  {
    nama: "026_aduan_wajib_login",
    ket: "Form pengaduan: tutup celah kirim tanpa login. Form di web sudah wajib login, jadi fungsi tidak berubah; hanya menghalangi pengiriman spam langsung dari luar oleh robot.",
    sql: `
drop policy if exists "kirim aduan" on public.aduan;
create policy "kirim aduan" on public.aduan for insert to authenticated with check (ditangani = false);
`,
  },
  {
    nama: "027_kategori_kegiatan_jadi_umum",
    ket: "Ganti nama kategori berita 'Kegiatan' menjadi 'Umum' pada semua berita lama",
    sql: `
update public.berita set kategori = 'Umum' where kategori = 'Kegiatan';
`,
  },
  {
    nama: "028_berita_reaksi_komentar",
    ket: "Suka/Tidak suka (umum, 1 per perangkat) + komentar (anggota login menulis, publik membaca, pemilik/pengurus menghapus) di akhir berita",
    sql: `
-- Tabel reaksi suka/tidak suka (publik, satu per perangkat lewat token)
create table if not exists public.berita_reaksi (
  id uuid primary key default gen_random_uuid(),
  berita_id uuid not null references public.berita(id) on delete cascade,
  token text not null,
  nilai smallint not null check (nilai in (-1, 1)),
  user_id uuid,
  dibuat timestamptz not null default now(),
  unique (berita_id, token)
);
create index if not exists idx_reaksi_berita on public.berita_reaksi(berita_id);
alter table public.berita_reaksi enable row level security;
revoke all on public.berita_reaksi from anon, authenticated;

-- Tabel komentar (anggota menulis, semua membaca, pemilik/pengurus menghapus)
create table if not exists public.berita_komentar (
  id uuid primary key default gen_random_uuid(),
  berita_id uuid not null references public.berita(id) on delete cascade,
  user_id uuid not null,
  nama text not null default 'Anggota',
  isi text not null,
  dibuat timestamptz not null default now()
);
create index if not exists idx_komentar_berita on public.berita_komentar(berita_id);
alter table public.berita_komentar enable row level security;
drop policy if exists "komentar baca" on public.berita_komentar;
create policy "komentar baca" on public.berita_komentar for select to anon, authenticated using (true);
drop policy if exists "komentar hapus" on public.berita_komentar;
create policy "komentar hapus" on public.berita_komentar for delete to authenticated
  using (user_id = auth.uid() or public.is_pengurus());

-- Fungsi: atur reaksi perangkat ini (nilai 1=suka, -1=tidak, selain itu=batal)
create or replace function public.reaksi_set(p_berita uuid, p_token text, p_nilai integer)
returns void language plpgsql security definer set search_path = public as $FUNC$
begin
  if p_token is null or length(p_token) < 8 or length(p_token) > 80 then
    raise exception 'token tidak valid';
  end if;
  if p_nilai not in (-1, 1) then
    delete from berita_reaksi where berita_id = p_berita and token = p_token;
    return;
  end if;
  insert into berita_reaksi (berita_id, token, nilai, user_id)
    values (p_berita, p_token, p_nilai::smallint, auth.uid())
    on conflict (berita_id, token) do update set nilai = excluded.nilai, user_id = excluded.user_id, dibuat = now();
end $FUNC$;

-- Fungsi: ringkasan reaksi (jumlah suka, tidak, dan nilai perangkat ini)
create or replace function public.reaksi_ringkas(p_berita uuid, p_token text)
returns table(suka bigint, tidak bigint, saya integer)
language sql stable security definer set search_path = public as $FUNC$
  select
    count(*) filter (where nilai = 1),
    count(*) filter (where nilai = -1),
    coalesce((select nilai from berita_reaksi where berita_id = p_berita and token = p_token limit 1), 0)::integer
  from berita_reaksi where berita_id = p_berita;
$FUNC$;

-- Fungsi: kirim komentar (hanya anggota login; nama diambil dari data asli)
create or replace function public.komentar_kirim(p_berita uuid, p_isi text)
returns uuid language plpgsql security definer set search_path = public as $FUNC$
declare v_uid uuid := auth.uid(); v_ns text; v_nama text; v_kn text; v_id uuid;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  if length(btrim(coalesce(p_isi, ''))) < 1 or length(p_isi) > 2000 then
    raise exception 'komentar tidak valid';
  end if;
  select nama, no_staff into v_nama, v_ns from pengguna where user_id = v_uid;
  v_nama := coalesce(nullif(btrim(v_nama), ''), 'Anggota');
  if v_ns is not null then
    select nama into v_kn from karyawan where no_staff = v_ns;
    if v_kn is not null and btrim(v_kn) <> '' then v_nama := v_kn; end if;
  end if;
  insert into berita_komentar (berita_id, user_id, nama, isi)
    values (p_berita, v_uid, v_nama, btrim(p_isi)) returning id into v_id;
  return v_id;
end $FUNC$;

grant execute on function public.reaksi_set(uuid, text, integer) to anon, authenticated;
grant execute on function public.reaksi_ringkas(uuid, text) to anon, authenticated;
grant execute on function public.komentar_kirim(uuid, text) to authenticated;
`,
  },
  {
    nama: "029_ketik_skor",
    ket: "Tes Ketik: tabel rekor KPM tertinggi tiap anggota untuk papan peringkat (nama + kpm + akurasi)",
    sql: `
create table if not exists public.ketik_skor (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  no_staff text,
  nama text not null default 'Anggota',
  kpm int not null default 0,
  akurasi int not null default 0,
  diperbarui timestamptz not null default now()
);
alter table public.ketik_skor enable row level security;
drop policy if exists "baca ketik_skor" on public.ketik_skor;
create policy "baca ketik_skor" on public.ketik_skor for select to authenticated using (true);
revoke insert, update, delete on public.ketik_skor from anon, authenticated;

-- Simpan rekor KPM tertinggi anggota (nama diambil dari data asli)
create or replace function public.ketik_simpan(p_kpm int, p_akurasi int)
returns void language plpgsql security definer set search_path = public as $FUNC$
declare v_uid uuid := auth.uid(); v_ns text; v_nama text; v_kn text; v_lama int;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  if p_kpm < 0 or p_kpm > 500 or p_akurasi < 0 or p_akurasi > 100 then
    raise exception 'nilai tidak valid';
  end if;
  select nama, no_staff into v_nama, v_ns from pengguna where user_id = v_uid;
  v_nama := coalesce(nullif(btrim(v_nama), ''), 'Anggota');
  if v_ns is not null then
    select nama into v_kn from karyawan where no_staff = v_ns;
    if v_kn is not null and btrim(v_kn) <> '' then v_nama := v_kn; end if;
  end if;
  select kpm into v_lama from ketik_skor where user_id = v_uid;
  if v_lama is null or p_kpm > v_lama then
    insert into ketik_skor (user_id, no_staff, nama, kpm, akurasi, diperbarui)
      values (v_uid, v_ns, v_nama, p_kpm, p_akurasi, now())
      on conflict (user_id) do update set kpm = excluded.kpm, akurasi = excluded.akurasi,
        nama = excluded.nama, no_staff = excluded.no_staff, diperbarui = now();
  end if;
end $FUNC$;
grant execute on function public.ketik_simpan(int, int) to authenticated;
`,
  },
  {
    nama: "030_snake_skor",
    ket: "Game Snake: tabel rekor skor tertinggi tiap anggota untuk papan peringkat",
    sql: `
create table if not exists public.snake_skor (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  no_staff text,
  nama text not null default 'Anggota',
  skor int not null default 0,
  diperbarui timestamptz not null default now()
);
alter table public.snake_skor enable row level security;
drop policy if exists "baca snake_skor" on public.snake_skor;
create policy "baca snake_skor" on public.snake_skor for select to authenticated using (true);
revoke insert, update, delete on public.snake_skor from anon, authenticated;

create or replace function public.snake_simpan(p_skor int)
returns void language plpgsql security definer set search_path = public as $FUNC$
declare v_uid uuid := auth.uid(); v_ns text; v_nama text; v_kn text; v_lama int;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  if p_skor < 0 or p_skor > 1000000 then raise exception 'nilai tidak valid'; end if;
  select nama, no_staff into v_nama, v_ns from pengguna where user_id = v_uid;
  v_nama := coalesce(nullif(btrim(v_nama), ''), 'Anggota');
  if v_ns is not null then
    select nama into v_kn from karyawan where no_staff = v_ns;
    if v_kn is not null and btrim(v_kn) <> '' then v_nama := v_kn; end if;
  end if;
  select skor into v_lama from snake_skor where user_id = v_uid;
  if v_lama is null or p_skor > v_lama then
    insert into snake_skor (user_id, no_staff, nama, skor, diperbarui)
      values (v_uid, v_ns, v_nama, p_skor, now())
      on conflict (user_id) do update set skor = excluded.skor,
        nama = excluded.nama, no_staff = excluded.no_staff, diperbarui = now();
  end if;
end $FUNC$;
grant execute on function public.snake_simpan(int) to authenticated;
`,
  },

  {
    nama: "031_ketenagakerjaan_ai",
    ket: "Ketenagakerjaan AI - Pustaka hukum dan pengelolaan dokumen pengurus",
    sql: "-- Opsional. Hanya jalankan di proyek uji yang sudah memiliki pengguna dan is_pengurus().\n\ncreate table if not exists public.fsbi_hukum_ai (\n id uuid primary key default gen_random_uuid(),\n judul text not null check(char_length(trim(judul)) between 1 and 160),\n sumber text not null check(char_length(trim(sumber)) between 1 and 500),\n isi text not null check(char_length(trim(isi)) between 1 and 500000),\n akses text not null default 'pengurus' check(akses in ('pengurus','anggota','publik')),\n status text not null default 'draf' check(status in ('draf','terbit','arsip')),\n dibuat timestamptz default now() not null\n);\nalter table public.fsbi_hukum_ai enable row level security;\nrevoke all on public.fsbi_hukum_ai from public,anon,authenticated;\ngrant select on public.fsbi_hukum_ai to anon,authenticated;\ngrant insert,update on public.fsbi_hukum_ai to authenticated;\ndrop policy if exists hukum_baca on public.fsbi_hukum_ai;\ncreate policy hukum_baca on public.fsbi_hukum_ai for select to anon,authenticated\nusing (status='terbit' and akses='publik');\ndrop policy if exists hukum_anggota on public.fsbi_hukum_ai;\ncreate policy hukum_anggota on public.fsbi_hukum_ai for select to authenticated\nusing (status='terbit' and akses='anggota' and exists(select 1 from public.pengguna where user_id=auth.uid() and peran='anggota'));\ndrop policy if exists hukum_kelola on public.fsbi_hukum_ai;\ncreate policy hukum_kelola on public.fsbi_hukum_ai for all to authenticated\nusing (public.is_pengurus()) with check(public.is_pengurus());",
  },
  {
    nama: "032_gemini_hukum",
    ket: "Pengaturan Gemini dan batas harian per akun (awal nonaktif)",
    sql: `
create table if not exists public.hukum_pengaturan (
 id int primary key check (id=1),
 aktif boolean not null default false,
 batas int not null default 5 check (batas between 1 and 30)
);
insert into public.hukum_pengaturan(id) values(1) on conflict do nothing;
create table if not exists public.hukum_kuota (
 akun uuid primary key references auth.users(id) on delete cascade,
 hari date not null,
 jumlah int not null
);
alter table public.hukum_pengaturan enable row level security;
alter table public.hukum_kuota enable row level security;
revoke all on public.hukum_pengaturan,public.hukum_kuota from public,anon,authenticated;
grant select,update on public.hukum_pengaturan to service_role;
grant select,insert,update on public.hukum_kuota to service_role;

create or replace function public.hukum_ambil(p_akun uuid, p_uji boolean)
returns text language plpgsql security invoker set search_path = '' as $fn$
declare
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  aktif_ai boolean;
  maksimum int;
begin
  select aktif,batas into aktif_ai,maksimum from public.hukum_pengaturan where id=1;
  if not found or (not aktif_ai and not p_uji) then return 'mati'; end if;
  insert into public.hukum_kuota as k (akun,hari,jumlah)
  values (p_akun,hari_ini,1)
  on conflict (akun) do update set hari=hari_ini,
    jumlah=case when k.hari=hari_ini then k.jumlah+1 else 1 end
  where k.hari<>hari_ini or k.jumlah<maksimum;
  if not found then return 'habis'; end if;
  return 'ok';
end $fn$;
revoke all on function public.hukum_ambil(uuid,boolean) from public,anon,authenticated;
grant execute on function public.hukum_ambil(uuid,boolean) to service_role;
`,
  },
  {
    nama: "033_catatan_internal",
    ket: "Catatan internal pengurus, kategori dan riwayat pendampingan",
    sql: `
create table public.ci_kategori (
 id uuid primary key default gen_random_uuid(),
 kelompok text not null check(length(trim(kelompok)) between 1 and 80),
 nama text not null check(length(trim(nama)) between 1 and 100),
 aktif boolean not null default true
);
create unique index ci_kat_unik on public.ci_kategori(lower(trim(kelompok)),lower(trim(nama)));
insert into public.ci_kategori(kelompok,nama) values
('Kecelakaan dan kesehatan','Laka Kerja'),
('Kecelakaan dan kesehatan','Laka Lantas'),
('Kecelakaan dan kesehatan','Penyakit Akibat Kerja (PAK)'),
('Kecelakaan dan kesehatan','Sakit Berkepanjangan'),
('Kecelakaan dan kesehatan','Meninggal Dunia'),
('Kecelakaan dan kesehatan','Keselamatan dan Kesehatan Kerja (K3)'),
('Kecelakaan dan kesehatan','BPJS Kesehatan'),
('Kecelakaan dan kesehatan','BPJS Ketenagakerjaan'),
('Hubungan industrial','Pemutusan Hubungan Kerja (PHK)'),
('Hubungan industrial','Surat Peringatan (SP)'),
('Hubungan industrial','Skorsing'),
('Hubungan industrial','Mutasi'),
('Hubungan industrial','Demosi / Penurunan Jabatan'),
('Hubungan industrial','Kontrak Kerja (PKWT)'),
('Hubungan industrial','Pengunduran Diri'),
('Hubungan industrial','Pensiun'),
('Hubungan industrial','Pelanggaran PKB'),
('Hubungan industrial','Pemanggilan HRD'),
('Hak dan kesejahteraan','Upah / Gaji'),
('Hak dan kesejahteraan','Lembur'),
('Hak dan kesejahteraan','Tunjangan dan Insentif'),
('Hak dan kesejahteraan','THR'),
('Hak dan kesejahteraan','Pesangon dan Kompensasi'),
('Hak dan kesejahteraan','Pemotongan Upah'),
('Hak dan kesejahteraan','Cuti dan Izin'),
('Hak dan kesejahteraan','Absensi / Kehadiran'),
('Hak dan kesejahteraan','Jam Kerja / Shift'),
('Perlindungan pekerja','Intimidasi / Ancaman'),
('Perlindungan pekerja','Pelecehan Seksual'),
('Perlindungan pekerja','Perundungan (Bullying)'),
('Perlindungan pekerja','Diskriminasi'),
('Perlindungan pekerja','Kekerasan Fisik / Verbal'),
('Perlindungan pekerja','Pemberangusan Serikat (Union Busting)'),
('Perlindungan pekerja','Perlindungan Pekerja Perempuan'),
('Perlindungan pekerja','Konflik Antarpekerja'),
('Perlindungan pekerja','Konflik dengan Atasan'),
('Sosial dan organisasi','Bantuan Sosial'),
('Sosial dan organisasi','Musibah / Bencana'),
('Sosial dan organisasi','Permasalahan Keluarga'),
('Sosial dan organisasi','Konsultasi Hukum'),
('Sosial dan organisasi','Pendampingan Anggota'),
('Sosial dan organisasi','Administrasi Keanggotaan'),
('Sosial dan organisasi','Permasalahan Internal Serikat'),
('Sosial dan organisasi','Aspirasi / Usulan'),
('Sosial dan organisasi','Lain-lain');

create table public.ci_kasus (
 id uuid primary key default gen_random_uuid(),
 nomor text unique not null, no_staff text not null, nama text not null, dept text not null,
 tgl date not null, kategori uuid not null references public.ci_kategori(id),
 judul text not null check(length(trim(judul)) between 1 and 160),
 prioritas text not null check(prioritas in ('Darurat','Tinggi','Sedang','Rendah')),
 status text not null, dibuat timestamptz not null default now()
);
create index ci_staff on public.ci_kasus(no_staff,dibuat desc);
create index ci_tanggal on public.ci_kasus(tgl desc);
create table public.ci_riwayat (
 id bigint generated always as identity primary key,
 kasus uuid not null references public.ci_kasus(id),
 penulis uuid not null, petugas text not null, waktu timestamptz not null default clock_timestamp(),
 status text not null check(status in ('Baru','Dalam pendampingan','Bipartit','Mediasi','PHI','Menunggu tindak lanjut','Selesai','Ditutup')),
 kronologi text not null, tindakan text not null, hasil text not null,
 check(length(kronologi)<=6000 and length(tindakan)<=6000 and length(hasil)<=6000)
);
create index ci_log on public.ci_riwayat(kasus,id);
create table public.ci_urutan (bulan text primary key, angka integer not null);
alter table public.ci_kategori enable row level security;
alter table public.ci_kasus enable row level security;
alter table public.ci_riwayat enable row level security;
alter table public.ci_urutan enable row level security;
revoke all on public.ci_kategori,public.ci_kasus,public.ci_riwayat,public.ci_urutan from public,anon,authenticated;
grant select on public.ci_kategori,public.ci_kasus,public.ci_riwayat to authenticated;
grant insert(kelompok,nama),update(aktif) on public.ci_kategori to authenticated;
create policy ci_kategori_pengurus on public.ci_kategori for all to authenticated using(public.is_pengurus()) with check(public.is_pengurus());
create policy ci_baca on public.ci_kasus for select to authenticated using(public.is_pengurus());
create policy ci_histori on public.ci_riwayat for select to authenticated using(public.is_pengurus());

create function public.ci_catat(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $ci$
declare
 v_id uuid := (p->>'kasus')::uuid;
 v_nama text;
 v_bulan text := to_char(now() at time zone 'Asia/Jakarta','YYYY-MM');
 v_urut integer;
 v_nomor text;
 v_kron text := trim(coalesce(p->>'kronologi',''));
 v_tindak text := trim(coalesce(p->>'tindakan',''));
 v_hasil text := trim(coalesce(p->>'hasil',''));
begin
 select coalesce(nullif(trim(nama),''),'Pengurus ' || left(user_id::text,8)) into v_nama
 from public.pengguna where user_id=auth.uid() and peran='pengurus';
 if not found then raise exception 'Khusus pengurus'; end if;
 if v_id is null then
   if v_kron='' then raise exception 'Isi kronologi'; end if;
   perform 1 from public.ci_kategori where id=(p->>'kategori')::uuid and aktif for share;
   if not found then raise exception 'Kategori tidak aktif'; end if;
   insert into public.ci_urutan as u(bulan,angka) values(v_bulan,1)
     on conflict(bulan) do update set angka=u.angka+1 returning angka into v_urut;
   v_nomor := 'CI/' || lpad(v_urut::text,greatest(3,length(v_urut::text)),'0') || '/' ||
     trim(to_char(now() at time zone 'Asia/Jakarta','RM')) || '/' || left(v_bulan,4);
   insert into public.ci_kasus(nomor,no_staff,nama,dept,tgl,kategori,judul,prioritas,status)
   select v_nomor,k.no_staff,k.nama,coalesce(nullif(k.dept,''),'-'),(p->>'tgl')::date,
     (p->>'kategori')::uuid,trim(p->>'judul'),p->>'prioritas',p->>'status'
   from public.karyawan k where k.no_staff=p->>'no_staff' returning id into v_id;
   if not found then raise exception 'Karyawan tidak ditemukan'; end if;
 else
   if v_tindak='' then raise exception 'Isi tindak lanjut'; end if;
   v_kron := '';
   update public.ci_kasus set status=p->>'status' where id=v_id;
   if not found then raise exception 'Kasus tidak ditemukan'; end if;
 end if;
 insert into public.ci_riwayat(kasus,penulis,petugas,status,kronologi,tindakan,hasil)
 values(v_id,auth.uid(),v_nama,p->>'status',v_kron,v_tindak,v_hasil);
 return v_id;
end $ci$;
revoke all on function public.ci_catat(jsonb) from public,anon;
grant execute on function public.ci_catat(jsonb) to authenticated;
`,
  },
  {
    nama: "034_keluhan_langsung",
    ket: "Catat otomatis semua kiriman baru dan aduan tertunda sebagai keluhan Baru, sesuai waktu kirim.",
    sql: `
-- Kunci pengiriman selama pemasangan dan pemrosesan antrean lama.
lock table public.aduan in share row exclusive mode;
alter table public.keluhan add column sumber_aduan uuid unique;
create index keluhan_terbaru_idx on public.keluhan(created_at desc,id desc);
create table public.keluhan_urutan (
  tahun int primary key, angka bigint not null
);
alter table public.keluhan_urutan enable row level security;
revoke all on public.keluhan_urutan from public,anon,authenticated;
insert into public.keluhan_urutan(tahun,angka)
select extract(year from k.tgl)::int,
       greatest(count(*),coalesce(max(substring(k.nomor from '^KEL-([0-9]{1,15})')::bigint),0))
from public.keluhan k group by 1;

create function public.proses_aduan_baru(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $fn$
declare
  a public.aduan%rowtype;
  peg public.karyawan%rowtype;
  d jsonb; org jsonb; staf text; t date; urut bigint; reg text; anonim boolean;
begin
  select * into a from public.aduan where id=p_id and not ditangani for update;
  if not found then return; end if;
  d := a.data;
  t := (a.created_at at time zone 'Asia/Jakarta')::date;
  anonim := coalesce(d->>'anonim','false')='true';
  if not anonim then
    select p.no_staff into staf from public.pengguna p where p.user_id=a.user_id and p.peran='anggota';
    if staf is null and a.user_id is null then
      staf := nullif(coalesce(a.no_staff,d->>'no'),'');
    end if;
    select * into peg from public.karyawan where no_staff=staf;
  end if;
  select cfg.v into org from public.pengaturan cfg where cfg.k='org';
  insert into public.keluhan_urutan as u(tahun,angka)
    values(extract(year from t)::int,1)
    on conflict(tahun) do update set angka=u.angka+1 returning angka into urut;
  reg := 'KEL-' || lpad(urut::text,greatest(3,length(urut::text)),'0') || '/' ||
    regexp_replace(coalesce(org->>'kode',''),'^ex/','') || '/' ||
    trim(to_char(t::timestamp,'RM')) || '/' || to_char(t::timestamp,'YYYY');
  insert into public.keluhan(sumber_aduan,created_at,tgl,kat,status,pic,judul,kro,tun,nomor,
    no_staff,nama,dept,posisi,serikat,telp,user_id)
  values(a.id,a.created_at,t,coalesce(nullif(d->>'kat',''),'Lainnya'),'Baru',
    coalesce(org->>'ketua',''),coalesce(nullif(d->>'judul',''),'(tanpa judul)'),
    coalesce(d->>'kro',''),coalesce(d->>'tun',''),reg,
    staf,case when anonim then '(tanpa nama)' else coalesce(peg.nama,nullif(d->>'nama',''),'(tanpa nama)') end,
    coalesce(peg.dept,d->>'dept',''),peg.posisi,
    case when peg.no_staff is null then '' when peg.serikat then 'ANGGOTA' else 'NON ANGGOTA' end,
    case when not anonim then coalesce(nullif(d->>'wa',''),peg.telp,peg.hp) end,a.user_id)
  on conflict(sumber_aduan) do nothing;
  update public.aduan set ditangani=true where id=a.id;
end $fn$;
revoke all on function public.proses_aduan_baru(uuid) from public,anon,authenticated;

create or replace function public.aduan_ke_keluhan() returns trigger
language plpgsql security definer set search_path = '' as $fn$
begin
  perform public.proses_aduan_baru(new.id);
  return new;
end $fn$;
drop trigger if exists aduan_ke_keluhan on public.aduan;
create trigger aduan_ke_keluhan after insert on public.aduan
  for each row execute function public.aduan_ke_keluhan();
drop policy if exists "kirim aduan" on public.aduan;
create policy "kirim aduan" on public.aduan for insert to authenticated
  with check (not ditangani and user_id=auth.uid());

do $lama$
declare v_id uuid;
begin
  for v_id in select id from public.aduan where not ditangani order by created_at,id loop
    perform public.proses_aduan_baru(v_id);
  end loop;
end $lama$;
`,
  },
  {
    nama: "035_file_bpjs_tk",
    ket: "Tautan file BPJS TK dari kolom S Excel untuk profil anggota",
    sql: "alter table public.karyawan add column if not exists bpjs_tk_url text;",
  },
  {
    nama: "036_isi_bacaan",
    ket: "Tulis artikel langsung di menu Bacaan dengan atau tanpa lampiran",
    sql: "alter table public.bacaan add column if not exists isi text;",
  },
  {
    nama: "037_sampul_bacaan",
    ket: "Gambar sampul artikel dan jumlah tayangan Bacaan",
    sql: `
alter table public.bacaan add column if not exists sampul text;
alter table public.bacaan add column if not exists dibaca bigint not null default 0;
create or replace function public.catat_baca_artikel(p_id uuid) returns bigint
language sql security definer set search_path = '' as $$
  update public.bacaan set dibaca = dibaca + 1
  where id = p_id and kategori = 'bacaan' and isi is not null
    and (not coalesce(khusus,false) or public.terdaftar())
  returning dibaca;
$$;
revoke all on function public.catat_baca_artikel(uuid) from public;
grant execute on function public.catat_baca_artikel(uuid) to anon, authenticated;
`,
  },
];
