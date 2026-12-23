import HalamanLayanan from "@/components/HalamanLayanan";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/kebijakan-privasi");

export default function Page() {
  return <HalamanLayanan title="Kebijakan Privasi" intro="Generator Link PDF memproses daftar nama dan tautan di browser Anda. File PDF tetap di Google Drive. Anda dapat menggunakan fitur Salin dari Drive tanpa menghubungkan akun Google.">
    <p>Kebijakan ini menjelaskan pengelolaan data di Generator Link PDF dan pencatatan kunjungan pada layanan Tools di fsbimadiun.or.id oleh SBTP-FSBI Madiun.</p>
    <h2>Akses Google Drive</h2>
    <p>Saat Anda memilih Hubungkan Google Drive, Google meminta izin baca metadata semua file yang dapat diakses akun Anda (drive.metadata.readonly). Cakupan izin ini lebih luas dari satu folder. Alat menggunakan izin itu untuk mencari dan menampilkan folder, lalu mengambil nama, ID dan tautan PDF di folder pilihan Anda. Alat juga memeriksa jenis file dan status sampah serta menggunakan kunci akses tautan bila diperlukan.</p>
    <p>Alat tidak mengunduh isi PDF, mengubah file atau membuka izin berbagi. Nama file dapat memuat nomor karyawan, nomor identitas dan nama lengkap. Browser memisahkannya untuk menyusun tabel, memeriksa duplikasi, dan membuat Excel atau CSV.</p>
    <h2>Penyimpanan dan pembagian data</h2>
    <p>Browser menghubungi Google Drive secara langsung. Generator menyimpan token sementara di memori tab dan tidak mengirim token, daftar file, hasil pemrosesan atau isi PDF ke server FSBI. Data dari Google digunakan hanya untuk fungsi yang Anda jalankan. FSBI tidak menjualnya atau menggunakannya untuk iklan maupun pelatihan model AI.</p>
    <p>Penggunaan dan transfer informasi dari Google API oleh Generator Link PDF mengikuti <a href="https://developers.google.com/terms/api-services-user-data-policy">Kebijakan Data Pengguna Layanan Google API</a>, termasuk persyaratan penggunaan terbatas (Limited Use).</p>
    <h2>Mengakhiri sesi dan menghapus data</h2>
    <p>Pilih <strong>Putuskan sesi</strong> untuk melepas koneksi di tab ini. Daftar yang sudah diambil masih terlihat sampai Anda memilih <strong>Kosongkan</strong>, memuat ulang atau menutup tab. Untuk mencabut izin aplikasi di Google, buka <a href="https://myaccount.google.com/connections">Koneksi Akun Google</a> dan pilih aplikasi FSBI.</p>
    <p>File unduhan dan salinan di papan klip tetap berada di perangkat Anda sampai Anda menghapus atau menggantinya. Jika memakai opsi Apps Script, skrip yang Anda jalankan di akun Google membuat spreadsheet di Drive Anda dan dapat menyimpan penanda sementara untuk melanjutkan proses. Hapus spreadsheet dan proyek skrip dari akun Anda bila tidak diperlukan.</p>
    <h2>Catatan kunjungan dan izin lokasi</h2>
    <p>Untuk memantau penggunaan layanan, saat Tools dengan fitur pencatatan dibuka tanpa login, situs mengirim nama alat dan informasi perangkat ke server FSBI. Jika browser mengizinkan lokasi, situs juga mengirim koordinat dan tingkat akurasinya. Anda dapat menolak atau mencabut izin lokasi lewat pengaturan situs di browser dan tetap menggunakan Generator Link PDF.</p>
    <p>Server meneruskan catatan tersebut, termasuk ringkasan sistem operasi dan browser, ke layanan pencatatan pengurus melalui Google Apps Script. Penanda sesi di browser membantu mencegah pencatatan berulang. Saat anggota masuk ke FSBI, catatan login dapat mencakup nama, nomor staf dan peran. Server tidak mencatat ulang kunjungan Tools untuk anggota yang sudah masuk.</p>
    <p>Menutup tab tidak menghapus catatan kunjungan yang sudah terkirim. Hubungi pengurus untuk menanyakan masa simpan atau meminta penghapusan catatan tersebut.</p>
  </HalamanLayanan>;
}
