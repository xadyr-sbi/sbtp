import Link from "next/link";

export default function Kepala({ kanan }: { kanan?: React.ReactNode }) {
  return (
    <header className="kepala">
      <Link href="/" className="merek">
        <span className="logo">FSBI</span>
        <span>
          SBTP-FSBI
          <small>Serikat Buruh Tingkat Perusahaan</small>
        </span>
      </Link>
      <div style={{ display: "flex", gap: ".5rem" }}>{kanan}</div>
    </header>
  );
}
