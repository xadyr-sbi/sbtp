"use client";

import Link from "next/link";
import { Ikon } from "./ui";

export function InputRp({ id, value, onChange, placeholder, kecil }: { id?: string; value: number; onChange: (v: number) => void; placeholder?: string; kecil?: boolean }) {
  return (
    <div className={"rp-in" + (kecil ? " kecil" : "")}>
      <span>Rp</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value ? Math.round(value).toLocaleString("id-ID") : ""}
        placeholder={placeholder || "0"}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 12)) || 0)}
      />
    </div>
  );
}

export function Seg<T extends string | number>({ value, onChange, opsi, label }: { value: T; onChange: (v: T) => void; opsi: { v: T; l: string }[]; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {opsi.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} className={value === o.v ? "on" : ""} onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function BalikAlat() {
  return (
    <Link href="/tools" className="balik"><Ikon n="left" s={18} />Semua tools</Link>
  );
}

export function bagikanTeks(teks: string) {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
    nav.share({ text: teks }).catch(() => {});
    return;
  }
  window.open("https://wa.me/?text=" + encodeURIComponent(teks), "_blank", "noopener");
}

export const simpanLokal = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export function bacaLokal<T>(k: string): T | null {
  try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; }
}
