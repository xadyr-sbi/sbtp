"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/dashboard", label: "📊 Ringkasan" },
  { href: "/dashboard/karyawan", label: "👷 Karyawan" },
  { href: "/dashboard/keluhan", label: "📣 Keluhan Anggota" },
  { href: "/dashboard/kta", label: "🪪 KTA" },
];

export default function Samping() {
  const path = usePathname();
  return (
    <nav className="samping">
      {MENU.map((m) => (
        <Link key={m.href} href={m.href} className={path === m.href ? "aktif" : ""}>
          {m.label}
        </Link>
      ))}
    </nav>
  );
}
