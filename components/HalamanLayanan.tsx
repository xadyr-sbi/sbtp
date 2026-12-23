import { Band, NavPublik } from "./Publik";
import TautanLayanan from "./TautanLayanan";
import s from "./Layanan.module.css";

export default function HalamanLayanan({ title, intro, children }: {
  title: string; intro: string; children: React.ReactNode;
}) {
  return <>
    <Band><div className="hero"><div className="slogan">SBTP-FSBI Madiun</div><h1>{title}</h1></div></Band>
    <main className="page">
      <div className={s.article}>
        <a className={s.back} href="/tools/link-pdf">← Generator Link PDF</a>
        <article>
          <small>Diperbarui 23 Desember 2026</small>
          <aside>{intro}</aside>
          {children}
          <h2>Hubungi pengurus</h2>
          <p>Untuk pertanyaan, laporan masalah, atau permintaan akses, koreksi dan penghapusan data, hubungi SBTP-FSBI Madiun di <a href="mailto:sbtp.fsbi@gmail.com">sbtp.fsbi@gmail.com</a>. Sebutkan nama layanan dan waktu kejadian. Hindari mengirim sandi, kode akses, tautan pribadi atau dokumen karyawan.</p>
        </article>
        <TautanLayanan />
      </div>
    </main>
    <NavPublik />
  </>;
}
