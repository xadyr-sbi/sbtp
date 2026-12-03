"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon } from "./ui";
import { TombolAkun, useAkun, rumahAkun } from "./Akun";

export function Band({ children, tall, kanan }: { children?: React.ReactNode; tall?: boolean; kanan?: React.ReactNode }) {
  return (
    <header className={"band" + (tall ? " tall" : "")}>
      <div className="band-top">
        <img className="logo" src="/logo.png" alt="Lambang FSBI" />
        <div style={{ flex: 1 }}>
          <div className="t1">SBTP-FSBI</div>
          <div className="t2">PT. Global Way Indonesia</div>
        </div>
        {kanan ?? <TombolAkun />}
      </div>
      {children}
    </header>
  );
}

const MENU = [
  { href: "/", label: "Beranda", ikon: "home" },
  { href: "/berita", label: "Berita", ikon: "news" },
  { href: "/bacaan", label: "Bacaan", ikon: "book" },
  { href: "/keluhan", label: "Keluhan", ikon: "chat" },
  { href: "/masuk", label: "Masuk", ikon: "user" },
];

export function NavPublik() {
  const p = usePathname();
  const a = useAkun();
  const menu = MENU.map((m) => (m.href === "/masuk" && a ? { href: rumahAkun(a), label: a.peran === "pengurus" ? "Dashboard" : "Akun saya", ikon: "user" } : m));
  return (
    <nav className="bnav" aria-label="Menu utama">
      {menu.map((m) => (
        <Link key={m.href} href={m.href} className={(m.href === "/" ? p === "/" : p.startsWith(m.href)) ? "on" : ""}>
          <Ikon n={m.ikon} />
          {m.label}
        </Link>
      ))}
    </nav>
  );
}
