"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Memunculkan elemen ber-kelas `.reveal` secara lembut saat masuk layar.
 * Berjalan sekali per perpindahan halaman; MutationObserver menangkap
 * elemen yang muncul belakangan (mis. setelah data dimuat).
 * Menghormati "kurangi gerakan" dari sistem pengguna.
 */
export default function RevealInit() {
  const path = usePathname();
  useEffect(() => {
    if (typeof window === "undefined") return;
    const diam = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const adaIO = "IntersectionObserver" in window;

    if (diam || !adaIO) {
      document.querySelectorAll<HTMLElement>(".reveal").forEach((e) => e.classList.add("in"));
      return;
    }

    const io = new IntersectionObserver(
      (ents) => {
        for (const en of ents) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        }
      },
      { rootMargin: "0px 0px -7% 0px", threshold: 0.08 }
    );
    const amati = () =>
      document.querySelectorAll<HTMLElement>(".reveal:not(.in)").forEach((e) => io.observe(e));
    amati();

    // tangkap elemen yang dirender setelah data dimuat
    const mo = new MutationObserver(() => amati());
    mo.observe(document.body, { childList: true, subtree: true });

    return () => { io.disconnect(); mo.disconnect(); };
  }, [path]);

  return null;
}
