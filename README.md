# Dashboard SBTP-FSBI

Dashboard Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen.
Dibuat dengan **Next.js** dan **Supabase**, lalu di-deploy ke **Vercel**.

## Halaman

| Alamat | Siapa yang bisa membuka | Isi |
|---|---|---|
| `/` | Umum | Ringkasan: jumlah karyawan, anggota, KTA aktif, keluhan, per bagian dan per status kerja. Hanya angka, tanpa nama atau NIK. |
| `/keluhan` | Umum | Formulir keluhan anggota. Boleh dikirim tanpa nama. |
| `/login` | Pengurus | Halaman masuk. |
| `/dashboard` | Pengurus | Ringkasan. |
| `/dashboard/karyawan` | Pengurus | Data karyawan: tambah, ubah, hapus, tandai anggota, impor Excel, unduh Excel. |
| `/dashboard/keluhan` | Pengurus | Baca keluhan, ubah status (baru, diproses, selesai), catat tanggapan, tombol WA. |
| `/dashboard/kta` | Pengurus | Buat, ubah, dan cetak Kartu Tanda Anggota. |

## Langkah pemasangan (sekali saja)

### 1. Supabase: buat tabel
1. Buka proyek Supabase, lalu **SQL Editor**, lalu **New query**.
2. Salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql), tempel di sana, lalu klik **Run**.

### 2. Supabase: akun pengurus
1. Buka **Authentication → Sign In / Providers**. Matikan **Allow new users to sign up** supaya orang lain tidak bisa mendaftar sendiri.
2. Buka **Authentication → Users → Add user → Create new user**. Isi email dan kata sandi pengurus, lalu centang **Auto Confirm User**.
   Semua akun yang dibuat di sini dianggap **pengurus**.

### 3. Vercel: hubungkan repo ini
1. Buka vercel.com, klik **Add New… → Project**, lalu pilih repo **xadyr-sbi/sbtp** dan klik **Import**.
2. Buka bagian **Environment Variables**, lalu isi dua variabel berikut:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL dari Supabase (**Project Settings → API**)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: kunci **anon / publishable** dari halaman yang sama
3. Klik **Deploy**.

> ⚠️ Jangan pernah memasukkan kunci **service_role** atau **secret** ke Vercel atau GitHub.

### 4. Isi data
Login di `/login`, buka menu **Karyawan**, klik **Impor Excel**, lalu pilih file ALL karyawan.
Kolom yang dikenali otomatis:

- NIK
- Nama
- Bagian/Departemen
- Jabatan
- Status
- JK atau L/P
- Tgl Masuk
- No HP
- Anggota

Kolom lain tetap disimpan sebagai data tambahan.
Impor ulang dengan NIK yang sama akan **memperbarui** data, bukan menggandakannya.

## Menjalankan di komputer (opsional)
```bash
cp .env.example .env.local   # lalu isi URL & kunci Supabase
npm install
npm run dev                  # buka http://localhost:3000
```

## Ganti warna tema
Ubah nilai `--utama` dan variabel lain di bagian atas `app/globals.css`.
