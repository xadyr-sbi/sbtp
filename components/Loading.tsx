"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Kerangka berkedip pengganti tulisan "Memuat…" */
export function Kerangka({ baris = 3, kartu = 1 }: { baris?: number; kartu?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }} aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: kartu }).map((_, k) => (
        <div className="sk-card" key={k}>
          <div className="sk" style={{ height: 18, width: "45%" }} />
          {Array.from({ length: baris }).map((_, i) => (
            <div key={i} style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="sk" style={{ width: 40, height: 40, borderRadius: "50%", flex: "none" }} />
              <div style={{ flex: 1, display: "grid", gap: 6 }}>
                <div className="sk" style={{ height: 13, width: `${70 - ((i * 13) % 30)}%` }} />
                <div className="sk" style={{ height: 11, width: `${45 - ((i * 7) % 20)}%` }} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function KerangkaAngka() {
  return (
    <div className="sk-card" aria-busy="true" aria-label="Memuat ringkasan">
      <div className="sk" style={{ height: 14, width: "50%" }} />
      <div className="sk" style={{ height: 12 }} />
      <div className="grid2 grid4">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 70 }} />)}</div>
    </div>
  );
}

export function Memuat({ teks = "Memuat…" }: { teks?: string }) {
  return <div className="memuat" role="status"><span className="spin" />{teks}</div>;
}

/** Garis kuning di atas layar saat pindah halaman */
export function NavProgress() {
  const path = usePathname();
  const sp = useSearchParams();
  const [w, setW] = useState(0);
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const klik = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      setOn(true);
      setW(12);
      if (t.current) clearInterval(t.current);
      t.current = setInterval(() => setW((x) => (x < 85 ? x + (90 - x) * 0.12 : x)), 180);
    };
    document.addEventListener("click", klik, true);
    return () => document.removeEventListener("click", klik, true);
  }, []);

  useEffect(() => {
    if (!on) return;
    if (t.current) clearInterval(t.current);
    setW(100);
    const h = setTimeout(() => { setOn(false); setW(0); }, 350);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, sp]);

  return on ? <div id="nprog" style={{ width: w + "%" }} /> : null;
}
