import { Fragment, type ReactNode } from "react";
import type { Blok } from "@/lib/berita";

// Deteksi tautan: URL lengkap (http/https), www., atau domain polos berakhiran dikenal (mis. bsu.kemnaker.go.id)
const URL_RE = /([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9][a-z0-9-]*\.)+(?:id|com|org|net|gov|edu|info|biz|dev|app|io|co|me|tv|int|mil)(?:\/[^\s]*)?)/gi;

/** Ubah URL di dalam teks menjadi tautan yang bisa diklik (buka tab baru, aman). */
function tautkan(teks: string, kunci: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(URL_RE.source, URL_RE.flags);
  let last = 0, n = 0, m: RegExpExecArray | null;
  while ((m = re.exec(teks))) {
    const cocok = m[0], pos = m.index;
    if (pos > last) out.push(<Fragment key={kunci + n++}>{teks.slice(last, pos)}</Fragment>);
    let url = cocok, ekor = "";
    const tp = url.match(/[.,;:!?)\]}'"]+$/); // tanda baca di ujung jangan ikut jadi tautan
    if (tp) { ekor = tp[0]; url = url.slice(0, -ekor.length); }
    const href = url.includes("@") ? "mailto:" + url : /^https?:\/\//i.test(url) ? url : "https://" + url;
    out.push(<a key={kunci + n++} href={href} target="_blank" rel="noopener noreferrer nofollow">{url}</a>);
    if (ekor) out.push(<Fragment key={kunci + n++}>{ekor}</Fragment>);
    last = pos + cocok.length;
  }
  if (last < teks.length) out.push(<Fragment key={kunci + n++}>{teks.slice(last)}</Fragment>);
  return out;
}

/** Teks dengan **tebal** dan tautan otomatis (tanpa HTML, aman) */
export function Teks({ v }: { v: string }) {
  const parts = v.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((s, i) => (s.startsWith("**") && s.endsWith("**") && s.length > 4 ? <strong key={i}>{s.slice(2, -2)}</strong> : <Fragment key={i}>{tautkan(s, "t" + i + "-")}</Fragment>))}</>;
}

export default function IsiBerita({ isi }: { isi: Blok[] }) {
  return (
    <div className="artikel">
      {isi.map((b, i) => {
        if (b.t === "h") return <h2 key={i}>{b.v}</h2>;
        if (b.t === "q") return <blockquote key={i}><Teks v={b.v} /></blockquote>;
        if (b.t === "img") return (
          <figure key={i}>
            <img src={b.src} alt={b.ket || ""} loading="lazy" />
            {b.ket && <figcaption>{b.ket}</figcaption>}
          </figure>
        );
        return b.v.split(/\n+/).filter(Boolean).map((p, j) => <p key={i + "-" + j}><Teks v={p} /></p>);
      })}
    </div>
  );
}
