import type { ReactNode } from "react";

function teks(s: string) {
  return s
    .split(/(\*\*[^*]+\*\*)/g)
    .map((p, i) => (i % 2 ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
}
const sel = (s: string) =>
  s
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((t) => t.trim());
export default function TeksBacaan({ isi }: { isi: string }) {
  const baris = isi.replace(/\r\n?/g, "\n").split("\n");
  const blok: ReactNode[] = [];
  for (let i = 0; i < baris.length; i++) {
    const s = baris[i].trim();
    if (!s) continue;
    if (
      s.includes("|") &&
      baris[i + 1]?.includes("|") &&
      sel(baris[i + 1]).every((v) => /^:?-{3,}:?$/.test(v))
    ) {
      const judul = sel(s),
        rows: string[][] = [];
      i++;
      while (baris[i + 1]?.includes("|")) rows.push(sel(baris[++i]));
      blok.push(
        <div
          className="tabelBaca"
          role="region"
          aria-label="Tabel bacaan"
          tabIndex={0}
          key={i}
        >
          <table>
            <thead>
              <tr>
                {judul.map((v, j) => (
                  <th scope="col" key={j}>
                    {teks(v)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, k) => (
                <tr key={k}>
                  {row.map((v, j) => (
                    <td key={j}>{teks(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^#{1,6}\s/.test(s))
      blok.push(<h2 key={i}>{teks(s.replace(/^#+\s+/, ""))}</h2>);
    else if (/^> /.test(s))
      blok.push(<blockquote key={i}>{teks(s.slice(2))}</blockquote>);
    else if (/^[-*] /.test(s)) {
      const list = [s.slice(2)];
      while (/^[-*] /.test(baris[i + 1]?.trim() || ""))
        list.push(baris[++i].trim().slice(2));
      blok.push(
        <ul key={i}>
          {list.map((v, k) => (
            <li key={k}>{teks(v)}</li>
          ))}
        </ul>,
      );
    } else blok.push(<p key={i}>{teks(baris[i])}</p>);
  }
  return <>{blok}</>;
}
