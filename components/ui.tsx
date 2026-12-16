"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const P: Record<string, React.ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21h15" /></>,
  chat: <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c1-4 4-5 7-5s6 1 7 5" /><path d="M16 4a3.5 3.5 0 0 1 0 7M18 15c2 .5 3.5 2 4 5" /></>,
  card: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="12" r="2.5" /><path d="M14 10h4M14 14h4" /></>,
  more: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  umkm: <><path d="M3 9l1.6-5h14.8L21 9" /><path d="M4 9h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M9 13h6" /></>,
  kuis: <><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 5H4v1a3 3 0 0 0 3 3M17 5h3v1a3 3 0 0 1-3 3" /></>,
  doc: <><path d="M6 3h9l4 4v14H6z" /><path d="M9 12h7M9 16h7" /></>,
  wa: <path d="M21 12a9 9 0 0 1-13 8l-5 1 1-5A9 9 0 1 1 21 12z" />,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  hukum: <><path d="M4 4h6a2 2 0 0 1 2 2v14a3 3 0 0 0-3-3H4z" /><path d="M20 4h-6a2 2 0 0 0-2 2v14a3 3 0 0 1 3-3h5z" /></>,
  cari: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  right: <path d="M9 6l6 6-6 6" />,
  out: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>,
  print: <><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></>,
  up: <><path d="M12 16V4M6 10l6-6 6 6" /><path d="M4 20h16" /></>,
  down: <><path d="M12 4v12M6 10l6 6 6-6" /><path d="M4 20h16" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  money: <><circle cx="12" cy="12" r="9" /><path d="M15 9c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.5 6 4.6 0 1.3-1.3 2.2-3 2.2-1.5 0-2.6-.6-3.1-1.6M12 6v1.5M12 16.5V18" /></>,
  news: <><rect x="3" y="4" width="15" height="16" rx="2" /><path d="M18 8h3v10a2 2 0 0 1-2 2h-1M7 8h7M7 12h7M7 16h4" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3" /></>,
  calc: <><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><path d="M8.5 6.5h7v3h-7zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4M8 14h2M12 14h2M16 14h.01M8 17.5h2M12 17.5h2" /></>,
  left: <path d="M15 6l-6 6 6 6" />,
  lock: <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
  share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></>,
  bell: <><path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15 6 8.5" /><path d="M10.2 20.5a2 2 0 0 0 3.6 0" /></>,
  chev: <path d="M6 9l6 6 6-6" />,
  gabung: <><rect x="3" y="4" width="7" height="16" rx="1.5" /><rect x="14" y="4" width="7" height="16" rx="1.5" /><path d="M10 12h4M12 10l2 2-2 2" /></>,
  tools: <path d="M14.5 6.5a4 4 0 0 0-5.3 5L3.5 17.2a1.8 1.8 0 0 0 2.6 2.6l5.7-5.7a4 4 0 0 0 5-5.3l-2.5 2.5-2.6-.4-.4-2.6z" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2.2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  check: <path d="M4 12l5 5L20 6" />,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  "eye-off": <><path d="M3 3l18 18" /><path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-3.2 4.1M6.2 6.2A18 18 0 0 0 2 12s3.6 7 10 7a10.8 10.8 0 0 0 4.1-.8" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  game: <><rect x="3" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" /></>,
};

export function Ikon({ n, s = 22, c }: { n: keyof typeof P | string; s?: number; c?: string }) {
  return (
    <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c || "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {P[n]}
    </svg>
  );
}

// ---------- toast ----------
export function toast(m: string) {
  window.dispatchEvent(new CustomEvent("sbtp-toast", { detail: m }));
}
export function ToastHost() {
  const [m, setM] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const h = (e: Event) => {
      setM((e as CustomEvent).detail);
      clearTimeout(t);
      t = setTimeout(() => setM(null), 3200);
    };
    window.addEventListener("sbtp-toast", h);
    return () => window.removeEventListener("sbtp-toast", h);
  }, []);
  return m ? <div className="toast" role="status">{m}</div> : null;
}

// ---------- tombol salin ----------
export function TombolSalin({ teks, label }: { teks: string; label?: string }) {
  const [ok, setOk] = useState(false);
  async function salin() {
    const t = String(teks || "");
    if (!t) return;
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand("copy"); document.body.removeChild(ta);
      } catch { toast("Gagal menyalin"); return; }
    }
    setOk(true);
    toast((label ? label + " " : "") + "tersalin");
    setTimeout(() => setOk(false), 1400);
  }
  return (
    <button type="button" className={"salin" + (ok ? " ok" : "")} onClick={salin}
      aria-label={"Salin" + (label ? " " + label : "")} title="Salin">
      <Ikon n={ok ? "check" : "copy"} s={15} />
    </button>
  );
}

// ---------- input kata sandi (dengan saklar lihat) ----------
export function KataSandi(props: {
  id?: string; name?: string; required?: boolean; autoComplete?: string;
  placeholder?: string; defaultValue?: string; minLength?: number;
}) {
  const { id = "pw", name = "pw", autoComplete = "current-password", ...rest } = props;
  const [lihat, setLihat] = useState(false);
  return (
    <div className="sandi">
      <input id={id} name={name} type={lihat ? "text" : "password"} autoComplete={autoComplete} {...rest} />
      <button type="button" className="sandi-mata" onClick={() => setLihat((v) => !v)} tabIndex={-1}
        aria-label={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"} aria-pressed={lihat}
        title={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}>
        <Ikon n={lihat ? "eye-off" : "eye"} s={19} />
      </button>
    </div>
  );
}

// ---------- lembar bawah (dialog) ----------
export function Sheet({ open, onClose, title, children, lebar }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; lebar?: boolean }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [geser, setGeser] = useState(false);
  const awal = useRef<{ px: number; py: number; x: number; y: number; r: DOMRect } | null>(null);

  useEffect(() => {
    if (!open) return;
    setPos({ x: 0, y: 0 });
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const hp = typeof window !== "undefined" && window.innerWidth < 700;
  function mulai(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const r = ((e.currentTarget as HTMLElement).parentElement as HTMLElement).getBoundingClientRect();
    awal.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, r };
    setGeser(true);
  }
  function gerak(e: React.PointerEvent) {
    const a = awal.current;
    if (!a) return;
    const vv = window.visualViewport;
    const W = vv?.width ?? window.innerWidth, H = vv?.height ?? window.innerHeight, T = vv?.offsetTop ?? 0;
    const M = 8; // jarak aman dari tepi layar / panel browser
    let dx = e.clientX - a.px, dy = e.clientY - a.py;
    // batasi supaya bagian atas pop-up tidak masuk ke bawah panel browser
    dy = Math.max(dy, T + M - a.r.top);
    if (!hp) {
      dy = Math.min(dy, T + H - M - a.r.bottom);
      dx = Math.max(Math.min(dx, W - M - a.r.right), M - a.r.left);
    }
    setPos(hp ? { x: 0, y: a.y + dy } : { x: a.x + dx, y: a.y + dy });
  }
  function selesai() {
    awal.current = null;
    setGeser(false);
    if (hp && pos.y > 140) onClose(); // tarik ke bawah untuk menutup
  }

  return createPortal(
    <div className="dlg" onClick={onClose}>
      <div
        className={"sheetc" + (lebar ? " lebar" : "") + (geser ? " drag" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{ transform: pos.x || pos.y ? `translate(${pos.x}px, ${pos.y}px)` : undefined }}
      >
        <div className="sheet-hd" onPointerDown={mulai} onPointerMove={gerak} onPointerUp={selesai} onPointerCancel={selesai} onDoubleClick={() => setPos({ x: 0, y: 0 })} title="Geser untuk memindahkan">
          <span className="grip" aria-hidden="true" />
          <div className="row-h" style={{ alignItems: "center", flexWrap: "nowrap" }}>
            <h2 style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</h2>
            <button className="btn s" onClick={onClose} aria-label="Tutup"><Ikon n="x" s={18} /></button>
          </div>
        </div>
        <div className="sheet-isi">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Bars({ items, max }: { items: { l: string; v: number; w: number; t: string }[]; max?: number }) {
  if (!items.length) return <p className="hint">Belum ada data.</p>;
  const mx = max ?? Math.max(1, ...items.map((i) => i.w));
  return (
    <div className="bars">
      {items.map((b, i) => (
        <div key={b.l + i}>
          <div className="top"><span title={b.l}>{b.l}</span><span>{b.t}</span></div>
          <div className="tr"><i style={{ width: `${(b.w / mx) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
