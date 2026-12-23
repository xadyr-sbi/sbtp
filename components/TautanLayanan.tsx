import Link from "next/link";
import s from "./Layanan.module.css";

export default function TautanLayanan() {
  return <footer className={s.footer}>
    <span>SBTP-FSBI Madiun</span>
    <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
    <Link href="/syarat-ketentuan">Syarat dan Ketentuan</Link>
  </footer>;
}
