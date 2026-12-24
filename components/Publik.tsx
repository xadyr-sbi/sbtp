"use client";

import { waLink } from "@/lib/fmt";
import { DEF_ORG } from "@/lib/types";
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

function WhatsAppSekretariat() {
  return (
    <a className="wa-sekretariat" href={waLink(DEF_ORG.wa)} target="_blank"
      rel="noopener noreferrer" aria-label="Hubungi sekretariat melalui WhatsApp" title="WhatsApp sekretariat">
      <svg width="27" height="27" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M12 1a10.9 10.9 0 0 0-9.45 16.34L1 23l5.8-1.52A10.9 10.9 0 1 0 12 1Zm0 2a8.9 8.9 0 1 1-4.56 16.55l-.37-.22-3.24.85.87-3.16-.24-.39A8.9 8.9 0 0 1 12 3Z"/>
        <path d="M8.4 6.8c-.35 0-.65.11-.91.4-.39.43-1.15 1.18-1.15 2.61 0 1.48 1.09 2.98 1.25 3.19.16.22 2.17 3.33 5.29 4.52 2.58.99 3.29.53 3.89.24.59-.29 1.42-1.19 1.52-2.04.09-.72.07-.86-.23-1.01l-2.56-1.23c-.32-.12-.48-.1-.68.18l-1.13 1.38c-.19.21-.36.22-.68.07a8.5 8.5 0 0 1-3.86-3.4c-.18-.3-.03-.46.1-.62.41-.47.84-.98.95-1.34.06-.19.02-.33-.06-.52l-.92-2.17c-.12-.25-.28-.26-.82-.26Z"/>
      </svg>
      <style>{`
        .wa-sekretariat {
          position:fixed; z-index:19; bottom:calc(83px + env(safe-area-inset-bottom));
          left:max(28px, calc(50% - 267px), min(58px, calc(8.333vw + 10px)));
          transform:translateX(-50%); display:grid; place-items:center;
          box-sizing:border-box; width:44px; height:44px; border:2px solid white;
          border-radius:50%; background:#16b95a; color:white; box-shadow:0 3px 10px #0003;
        }
        .wa-sekretariat:hover { background:#108b48; color:white }
        .wa-sekretariat:focus-visible { outline:3px solid var(--ink); outline-offset:3px }
        @media(min-width:960px) {
          .wa-sekretariat { left:22px; bottom:22px; transform:none }
        }
      `}</style>
    </a>
  );
}

export function NavPublik() {
  const p = usePathname();
  const a = useAkun();
  const menu = MENU.map((m) => (m.href === "/masuk" && a ? { href: rumahAkun(a), label: a.peran === "pengurus" ? "Dashboard" : "Akun saya", ikon: "user" } : m));
  return (
    <>
    <WhatsAppSekretariat />
    <nav className="bnav pub" aria-label="Menu utama">
      {menu.map((m) => (
        <Link key={m.href} href={m.href} className={(m.href === "/" ? p === "/" : p.startsWith(m.href)) ? "on" : ""}>
          <Ikon n={m.ikon} />
          {m.label}
        </Link>
      ))}
    </nav>
    </>
  );
}
