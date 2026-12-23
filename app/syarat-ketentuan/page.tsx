import HalamanLayanan from "@/components/HalamanLayanan";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/syarat-ketentuan");

export default function Page() {
  return <HalamanLayanan title="Syarat dan Ketentuan" intro="Gunakan Generator Link PDF hanya untuk dokumen yang Anda berwenang kelola. Periksa nama, nomor, tautan dan penerima sebelum membagikan hasil.">
    <h2>Penggunaan layanan</h2>
    <p>SBTP-FSBI Madiun menyediakan Generator Link PDF untuk menyusun daftar tautan dari nama file dan mengekspornya ke Excel atau CSV. Anda dapat memakai alat tanpa akun FSBI. Koneksi langsung ke Google Drive memerlukan akun Google yang diizinkan dan persetujuan akses metadata.</p>
    <h2>Tanggung jawab pengguna</h2>
    <p>Gunakan akun dan folder yang Anda miliki atau yang pengelolaannya dipercayakan kepada Anda. Jangan mencoba melewati pembatasan akses, mengambil data tanpa izin, atau menyebarkan dokumen pribadi kepada pihak yang tidak berhak.</p>
    <h2>Periksa hasil sebelum dibagikan</h2>
    <p>Generator membaca nama file, bukan isi PDF. Status “Siap” hanya menunjukkan format nama sesuai dan nomor karyawan unik dalam daftar. Status ini tidak menjamin bahwa isi file cocok dengan nama penerima atau penerima sudah punya akses.</p>
    <p>Periksa baris yang ditandai dan filter yang aktif saat mengunduh. Koreksi nama di tabel tidak mengubah file di Drive. Simpan hasil sebelum menutup tab.</p>
    <h2>Kerahasiaan dan akses</h2>
    <p>Unduhan dapat berisi data banyak orang. Simpan di perangkat yang aman. Jika membagikan slip gaji, kirim hanya tautan milik penerima yang bersangkutan dan periksa izin aksesnya di Google Drive. Hindari membagikan seluruh spreadsheet atau mengubah folder menjadi publik.</p>
    <h2>Layanan Google</h2>
    <p>Ketersediaan folder bergantung pada izin akun, jaringan, dan batas layanan Google. Tinjau skrip dan izin yang diminta sebelum menjalankan opsi Apps Script. Penggunaan layanan Google juga mengikuti <a href="https://policies.google.com/terms?hl=id">Persyaratan Layanan Google</a>.</p>
    <p>Baca <a href="/kebijakan-privasi">Kebijakan Privasi</a> untuk mengetahui cara kerja akses Drive, izin lokasi dan penghapusan data.</p>
  </HalamanLayanan>;
}
