# Dashboard SBTP-FSBI

Dashboard Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen, PT. Global Way Indonesia.
Dibangun dengan **Next.js 16** dan **Supabase**, lalu di-deploy di **Vercel**. Tampilannya dirancang untuk HP lebih dulu.

## Halaman

| Alamat | Untuk | Isi |
|---|---|---|
| `/` | Umum | Ringkasan keanggotaan (hanya angka), kepadatan per departemen, laporan keuangan, bacaan terbaru |
| `/bacaan` | Umum | Bacaan dan laporan keuangan (PDF) |
| `/keluhan` | Umum / anggota | Formulir keluhan, boleh tanpa nama |
| `/masuk` | Anggota & pengurus | Anggota masuk dengan No. Staff, pengurus masuk dengan email |
| `/aktivasi` | Anggota | Aktivasi akun dengan kode dari pengurus; juga untuk ganti kata sandi yang lupa |
| `/anggota` | Anggota | KTA digital, status keluhan, data diri |
| `/p` | Pengurus | Beranda: hal yang perlu ditindaklanjuti, saldo kas, ringkasan |
| `/p/karyawan` | Pengurus | Impor Excel ALL EMPLOYEE, cari dan saring, detail, pas foto, CSV |
| `/p/keluhan` | Pengurus | Kotak masuk formulir, catat keluhan, cetak laporan per kasus, rekap bulanan |
| `/p/kta` | Pengurus | Cetak KTA A4 (10 per lembar, bolak-balik), kode aktivasi akun anggota |
| `/p/iuran` | Pengurus | Buku iuran dan saldo kas berjalan |
| `/p/surat` | Pengurus | Pembuat surat dengan kop resmi, 6 template, arsip |
| `/p/bacaan` | Pengurus | Tambah bacaan dan laporan keuangan (PDF) |
| `/p/broadcast` | Pengurus | Broadcast WA satu per satu ke anggota aktif |
| `/p/pengaturan` | Pengurus | Data organisasi, tanda tangan, cadangan/pulihkan, akun pengurus |

## Pemasangan

### 1. Supabase: buat tabel
Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**.

### 2. Supabase: akun pengurus pertama
1. Buka **Authentication → Sign In / Providers**, lalu matikan **Allow new users to sign up**.
2. Buka **Authentication → Users → Add user → Create new user**. Isi email dan kata sandi, lalu centang **Auto Confirm User**.
3. Kembali ke **SQL Editor** dan jalankan perintah berikut. Ganti emailnya terlebih dahulu:
   ```sql
   insert into public.pengguna (user_id, peran, nama)
     select id, 'pengurus', 'Sunardi' from auth.users where email = 'GANTI@email.com'
     on conflict (user_id) do update set peran = 'pengurus';
   ```
Pengurus berikutnya bisa ditambahkan langsung dari menu **Pengaturan** di dashboard.

### 3. Vercel: Environment Variables
| Key | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxxx.supabase.co`, tanpa `/rest/v1` di belakangnya |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | kunci **Publishable** (`sb_publishable_…`) |
| `SUPABASE_SERVICE_ROLE_KEY` | kunci **Secret** (`sb_secret_…`). Kunci ini **hanya diisi di Vercel** dan dipakai untuk aktivasi akun anggota serta menambah pengurus |

Setelah variabel diubah, buka **Deployments**, klik **⋯** pada deployment terakhir, lalu pilih **Redeploy**.

### 4. Isi data
1. Masuk sebagai pengurus, buka **Pengaturan**, lalu klik **Pulihkan dari file** dan pilih file cadangan `.json` dari dashboard lama.
2. Buka **Karyawan**, lalu klik **Unggah / perbarui** dan pilih file `ALL_EMPLOYEE_GWI.xlsm`.
3. Buka **KTA & aktivasi**, pilih anggota, lalu klik **Buat kode**. Bagikan kodenya dengan cara dicetak atau dikirim lewat WA.

## Catatan teknis
- Browser tidak langsung menghubungi `supabase.co`. Semua permintaan lewat `/sb/*` di domain Vercel (lihat `next.config.ts`), karena domain Supabase diblokir oleh sebagian provider internet di Indonesia.
- Hak akses diatur dengan Row Level Security. Orang umum hanya melihat angka ringkasan dan bacaan. Anggota hanya melihat data dan keluhannya sendiri. Pengurus melihat semua data.
- Akun anggota memakai email buatan `<no_staff>@anggota.sbtp-fsbi.id`. Anggota tidak perlu tahu email ini, karena cukup masuk dengan No. Staff.
