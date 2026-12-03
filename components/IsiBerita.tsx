import type { Blok } from "@/lib/berita";

/** Teks dengan **tebal** (tanpa HTML, aman) */
export function Teks({ v }: { v: string }) {
  const parts = v.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((s, i) => (s.startsWith("**") && s.endsWith("**") && s.length > 4 ? <strong key={i}>{s.slice(2, -2)}</strong> : s))}</>;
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
