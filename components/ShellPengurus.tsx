"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase/client";
import { Ikon } from "./ui";
import { TombolAkun } from "./Akun";
import { TemaToggle } from "./TemaToggle";

export const MENU_P: { href: string; label: string; ikon: string; hp?: boolean; grup?: string }[] = [
  { href: "/p", label: "Beranda", ikon: "home", hp: true, grup: "Utama" },
  { href: "/p/karyawan", label: "Karyawan", ikon: "users", hp: true },
  { href: "/p/keluhan", label: "Keluhan", ikon: "chat", hp: true },
  { href: "/p/kta", label: "KTA & aktivasi", ikon: "card", hp: true },
  { href: "/p/catatan", label: "Catatan Internal", ikon: "doc" },
  { href: "/p/iuran", label: "Buku iuran", ikon: "wallet", grup: "Organisasi" },
  { href: "/p/kuis", label: "Kuis Lomba", ikon: "kuis" },
  { href: "/p/berita", label: "Berita", ikon: "news" },
  { href: "/p/surat", label: "Surat", ikon: "doc" },
  { href: "/p/hukum", label: "Ketenagakerjaan AI", ikon: "hukum" },
  { href: "/p/bacaan", label: "Bacaan & keuangan", ikon: "book" },
  { href: "/p/broadcast", label: "Broadcast WA", ikon: "wa" },
  { href: "/p/tools", label: "Tools pengurus", ikon: "tools" },
  { href: "/p/pengaturan", label: "Pengaturan", ikon: "gear", grup: "Sistem" },
];

export async function keluar(router: ReturnType<typeof useRouter>) {
  await sb().auth.signOut();
  router.replace("/");
  router.refresh();
}

export default function ShellPengurus({ email, children }: { email: string; children: React.ReactNode }) {
  const p = usePathname();
  const router = useRouter();
  const on = (h: string) => (h === "/p" ? p === "/p" : p.startsWith(h));
  return (
    <div className="shell">
      <aside className="side" aria-label="Menu pengurus">
        <div className="brand"><img src="/logo.png" alt="" />SBTP-FSBI</div>
        {MENU_P.map((m) => (
          <div key={m.href} style={{ display: "contents" }}>
            {m.grup && <div className="lbl">{m.grup}</div>}
            <Link href={m.href} className={on(m.href) ? "on" : ""}><Ikon n={m.ikon} s={20} />{m.label}</Link>
          </div>
        ))}
        <div style={{ flex: 1 }} />
        <Link href="/tools" target="_blank"><Ikon n="tools" s={20} />Tools buruh</Link>
        <Link href="/" target="_blank"><Ikon n="home" s={20} />Halaman umum</Link>
        <a href="#" onClick={(e) => { e.preventDefault(); keluar(router); }}><Ikon n="out" s={20} />Keluar</a>
        <p className="hint" style={{ padding: "6px 12px" }}>{email}</p>
      </aside>
      <div>{children}</div>
      <nav className="bnav" aria-label="Menu pengurus">
        {MENU_P.filter((m) => m.hp).map((m) => (
          <Link key={m.href} href={m.href} className={on(m.href) ? "on" : ""}><Ikon n={m.ikon} />{m.label.split(" ")[0]}</Link>
        ))}
        <Link href="/p/lainnya" className={["/p/catatan", "/p/iuran", "/p/kuis", "/p/berita", "/p/surat", "/p/bacaan", "/p/broadcast", "/p/tools", "/p/pengaturan", "/p/lainnya"].some((x) => p.startsWith(x)) ? "on" : ""}><Ikon n="more" />Lainnya</Link>
      </nav>
    </div>
  );
}

export function PBand({ judul, sub, children }: { judul: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="band">
      <div className="band-top">
        <img className="logo" src="/logo.png" alt="" style={{ width: 38, height: 38 }} />
        <div style={{ flex: 1 }}>
          {sub && <div className="t2">{sub}</div>}
          <div className="t1" style={{ fontSize: 20 }}>{judul}</div>
        </div>
        <TemaToggle />
        <TombolAkun />
      </div>
      {children && <div style={{ maxWidth: 1100, margin: "14px auto 0" }}>{children}</div>}
    </header>
  );
}
