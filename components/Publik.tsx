"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Ikon } from "./ui";
import { TombolAkun, useAkun, rumahAkun } from "./Akun";
import { TemaToggle } from "./TemaToggle";

export function Band({ children, tall, kanan }: { children?: React.ReactNode; tall?: boolean; kanan?: React.ReactNode }) {
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const on = () => el.classList.toggle("turun", window.scrollY > 6);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={"band" + (tall ? " tall" : "")}>
      <div className="band-top" ref={topRef}>
        <img className="logo" src="/logo.png" alt="Lambang FSBI" />
        <div style={{ flex: 1 }}>
          <div className="t1">SBTP-FSBI</div>
          <div className="t2">PT. Global Way Indonesia</div>
        </div>
        <TopNav />
        <TemaToggle />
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
  { href: "/tools", label: "Tools", ikon: "tools" },
  { href: "/masuk", label: "Masuk", ikon: "user" },
];

export function TopNav({ menu }: { menu?: { href: string; label: string }[] }) {
  const p = usePathname();
  const L = menu || MENU.filter((m) => m.href !== "/masuk");
  return (
    <nav className="topnav" aria-label="Menu">
      {L.map((m) => (
        <Link key={m.href} href={m.href} className={(m.href === "/" ? p === "/" : p.startsWith(m.href.split("#")[0]) && m.href !== "/") ? "on" : ""}>{m.label}</Link>
      ))}
    </nav>
  );
}

export function NavPublik() {
  const p = usePathname();
  const a = useAkun();
  const menu = MENU.map((m) => (m.href === "/masuk" && a ? { href: rumahAkun(a), label: a.peran === "pengurus" ? "Dashboard" : "Akun saya", ikon: "user" } : m));
  return (
    <nav className="bnav pub" aria-label="Menu utama">
      {menu.map((m) => (
        <Link key={m.href} href={m.href} className={(m.href === "/" ? p === "/" : p.startsWith(m.href)) ? "on" : ""}>
          <Ikon n={m.ikon} />
          {m.label}
        </Link>
      ))}
    </nav>
  );
}
