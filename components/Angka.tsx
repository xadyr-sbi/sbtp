"use client";

import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/fmt";

/** Angka yang menghitung naik dari 0 ke nilainya saat pertama terlihat di layar. */
export function Angka({ n: n0, ms = 900 }: { n: number | undefined; ms?: number }) {
  const n = n0 ?? 0;
  const [v, setV] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const jalan = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const diam = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (diam || !("IntersectionObserver" in window) || n <= 0) { setV(n); return; }

    const io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        if (e.isIntersecting && !jalan.current) {
          jalan.current = true;
          const t0 = performance.now();
          const tik = (t: number) => {
            const p = Math.min(1, (t - t0) / ms);
            setV(Math.round(n * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(tik);
          };
          requestAnimationFrame(tik);
          io.disconnect();
        }
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [n, ms]);

  return <span ref={ref}>{num(v)}</span>;
}
