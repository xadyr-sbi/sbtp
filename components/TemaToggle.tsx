"use client";

import { useEffect, useState } from "react";

/** Tombol ganti tema terang/gelap (matahari/bulan). Pilihan disimpan di localStorage. */
export function TemaToggle() {
  const [tema, setTema] = useState<"terang" | "gelap" | null>(null);

  useEffect(() => {
    let t = localStorage.getItem("tema");
    if (t !== "terang" && t !== "gelap") {
      t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang";
    }
    setTema(t as "terang" | "gelap");
    document.documentElement.style.colorScheme = t === "gelap" ? "dark" : "light";
  }, []);

  function ganti() {
    const t = tema === "gelap" ? "terang" : "gelap";
    setTema(t);
    try { localStorage.setItem("tema", t); } catch {}
    document.documentElement.style.colorScheme = t === "gelap" ? "dark" : "light";
  }

  const gelap = tema === "gelap";
  return (
    <button
      type="button"
      className="tema-btn"
      onClick={ganti}
      aria-label={gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      title={gelap ? "Mode terang" : "Mode gelap"}
    >
      {tema === null ? (
        <span style={{ width: 20, height: 20, display: "block" }} />
      ) : gelap ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
          <path d="M12 2.5v2.4M12 19.1v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none">
          <path d="M20.5 14.3A8.2 8.2 0 0 1 9.7 3.5a8.2 8.2 0 1 0 10.8 10.8z" />
        </svg>
      )}
    </button>
  );
}
