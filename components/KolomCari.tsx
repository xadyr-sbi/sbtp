"use client";

import { useRef } from "react";
import { Ikon } from "./ui";

type Props = {
  children: React.ReactNode;
  label: string;
  submit?: boolean;
  disabled?: boolean;
  className?: string;
};

export function KolomCari({ children, label, submit, disabled, className = "" }: Props) {
  const wadah = useRef<HTMLSpanElement>(null);

  // Filter langsung sudah mengikuti tiap ketikan. OK menutup keyboard tanpa
  // mengirim formulir lain yang mungkin membungkus filter ini.
  function selesai() {
    const input = wadah.current?.querySelector("input");
    if (!input) return;
    input.blur();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      wadah.current?.animate(
        [{ boxShadow: "0 0 0 2px var(--red2)" }, { boxShadow: "0 0 0 2px transparent" }],
        { duration: 380 }
      );
    }
  }

  return (
    <span ref={wadah} className={`kolom-cari ${className}`}
      onKeyDown={(e) => {
        if (submit || e.key !== "Enter" || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        e.stopPropagation();
        selesai();
      }}>
      {children}
      <button type={submit ? "submit" : "button"} disabled={disabled}
        className="lensa-cari" aria-label={label} title={label}
        onClick={submit ? undefined : selesai}>
        <Ikon n="cari" s={20} />
      </button>
    </span>
  );
}
