"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { Seg } from "@/components/Alat";
import { DropCentang, type OpsiCentang } from "@/components/DropCentang";
import { num, unduh } from "@/lib/fmt";
import {
  bacaBerkas, buatHasil, daftarKolom, gabung, huruf, labelKunci, tebakJudul, teks,
  type Berkas, type Hasil, type Setelan,
} from "@/lib/gabungExcel";

function Zona({ judul, ket, berkas, lembar, onFile, onLembar, judulRow, onJudul, sibuk }: {
  judul: string; ket: string; berkas: Berkas | null; lembar: number; onFile: (f: File) => void;
  onLembar: (i: number) => void; judulRow: number; onJudul: (i: number) => void; sibuk: boolean;
}) {
  const [drag, setDrag] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  const L = berkas?.lembar[lembar];
  const nData = L ? L.grid.slice(judulRow + 1).filter((r) => r.some((s) => s && teks(s) !== "")).length : 0;
  return (
    <section className="card">
      <div className="row-h"><h2>{judul}</h2><span className="small mut">{ket}</span></div>
      <label
        className={"drop" + (drag ? " on" : "")}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
      >
        <span className="ico r"><Ikon n={berkas ? "doc" : "up"} s={20} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          {berkas ? <><b style={{ overflowWrap: "anywhere" }}>{berkas.nama}</b><br /><span className="small mut">{num(nData)} baris data · {L?.nKolom || 0} kolom</span></>
            : <><b>{sibuk ? "Membaca…" : "Pilih file Excel"}</b><br /><span className="small mut">.xlsx, .xls, atau .csv — bisa juga diseret ke sini</span></>}
        </span>
        <span className="btn s">{berkas ? "Ganti" : "Pilih"}</span>
        <input ref={inp} type="file" accept=".xlsx,.xlsm,.xls,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
      </label>
      {berkas && L && (
        <div className={berkas.lembar.length > 1 ? "two" : "form"}>
          {berkas.lembar.length > 1 && (
            <div className="fld">
              <label className="lbl-f" htmlFor={judul + "-s"}>Sheet</label>
              <select id={judul + "-s"} value={lembar} onChange={(e) => onLembar(Number(e.target.value))}>
                {berkas.lembar.map((l, i) => <option key={i} value={i}>{l.nama}</option>)}
              </select>
            </div>
          )}
          <div className="fld">
            <label className="lbl-f" htmlFor={judul + "-j"}>Baris judul kolom</label>
            <select id={judul + "-j"} value={judulRow} onChange={(e) => onJudul(Number(e.target.value))}>
              {L.grid.slice(0, 30).map((row, i) => (
                <option key={i} value={i}>Baris {i + 1}: {row.map((s) => teks(s)).filter(Boolean).slice(0, 3).join(" · ").slice(0, 50) || "(kosong)"}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </section>
  );
}

export default function GabungExcel() {
  const [fL, setFL] = useState<Berkas | null>(null);
  const [fB, setFB] = useState<Berkas | null>(null);
  const [sL, setSL] = useState(0), [sB, setSB] = useState(0);
  const [jL, setJL] = useState(0), [jB, setJB] = useState(0);
  const [kunci, setKunci] = useState<number[]>([]);
  const [timpa, setTimpa] = useState<number[]>([]);
  const [acuan, setAcuan] = useState<"isi" | "baris">("isi");
  const [mode, setMode] = useState<"semua" | "salah">("semua");
  const [tambahBaru, setTambahBaru] = useState(true);
  const [warnai, setWarnai] = useState(true);
  const [log, setLog] = useState(true);
  const [sibuk, setSibuk] = useState<"" | "lama" | "baru" | "unduh">("");

  async function muat(f: File, jenis: "lama" | "baru") {
    setSibuk(jenis);
    try {
      const b = await bacaBerkas(f);
      if (!b.lembar.some((l) => l.nKolom)) throw new Error("File kosong.");
      const i = Math.max(0, b.lembar.findIndex((l) => l.nKolom > 0));
      if (jenis === "lama") { setFL(b); setSL(i); setJL(tebakJudul(b.lembar[i])); }
      else { setFB(b); setSB(i); setJB(tebakJudul(b.lembar[i])); }
    } catch (e) {
      toast("Gagal membaca " + f.name + ": " + (e as Error).message);
    } finally { setSibuk(""); }
  }

  const lama = fL?.lembar[sL], baru = fB?.lembar[sB];
  const kolom = useMemo(() => {
    if (!lama) return [];
    const a = daftarKolom(lama, jL);
    const b = baru ? daftarKolom(baru, jB) : [];
    return Array.from({ length: Math.max(a.length, b.length) }, (_, c) => ({ c, huruf: huruf(c), judul: a[c]?.judul || b[c]?.judul || "" }));
  }, [lama, baru, jL, jB]);

  // pilihan awal tiap kali file lama / baris judul berganti
  useEffect(() => {
    if (!kolom.length) return;
    const k = kolom.find((x) => /\b(nik|staff\s*no|no\.?\s*staff|no\.?\s*induk|nip|id)\b/i.test(x.judul)) || kolom[0];
    setKunci([k.c]);
    setTimpa(kolom.filter((x) => x.c !== k.c && x.judul).map((x) => x.c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lama, jL]);

  const opsiKunci: OpsiCentang[] = kolom.map((x) => ({ v: x.c, kode: x.huruf, l: x.judul }));
  const opsiTimpa: OpsiCentang[] = kolom.map((x) => ({ v: x.c, kode: x.huruf, l: x.judul, kunci: kunci.includes(x.c) ? "acuan" : undefined }));
  const timpaAktif = timpa.filter((c) => !kunci.includes(c));

  const setelan: Setelan = { judulLama: jL, judulBaru: jB, kunci, timpa: timpaAktif, acuan, mode, tambahBaru, warnai, log };
  const siap = !!(lama && baru && (kunci.length || acuan === "baris"));
  const hasil: Hasil | null = useMemo(
    () => (siap ? gabung(lama!, baru!, setelan) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [siap, lama, baru, jL, jB, kunci.join(), timpaAktif.join(), acuan, mode, tambahBaru],
  );

  async function unduhHasil() {
    if (!fL || !lama || !baru || !hasil) return;
    setSibuk("unduh");
    try {
      const r = await buatHasil(fL, lama, baru, setelan, hasil);
      unduh(r.nama, r.blob, r.blob.type);
      toast(r.formatAsli ? "Hasil diunduh. Format file lama tetap dipertahankan." : "Hasil diunduh (disusun ulang dari isi file lama).");
    } catch (e) {
      toast("Gagal membuat file: " + (e as Error).message);
    } finally { setSibuk(""); }
  }

  const jl = (c: number) => `${huruf(c)} — ${kolom[c]?.judul || "(tanpa judul)"}`;

  return (
    <>
      <PBand judul="Gabung data Excel" sub="Tools pengurus" />
      <main className="page">
        <Link href="/p/tools" className="small" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, textDecoration: "none" }}><Ikon n="left" s={16} />Tools pengurus</Link>

        <section className="card">
          <h2>Aturan penggabungan</h2>
          <ul className="gb-aturan">
            <li><b>Data baru berbeda</b> → data lama ditimpa</li>
            <li><b>Data baru kosong / sama</b> → data lama tetap</li>
            <li><b>Tidak ada di file baru</b> → baris lama tetap</li>
            <li><b>Hanya ada di file baru</b> → ditambahkan di bawah</li>
          </ul>
          <p className="hint"><Ikon n="lock" s={13} /> Diproses di HP/komputer Anda sendiri. File tidak dikirim ke server.</p>
        </section>

        <div className="cols">
          <Zona judul="1. File data lama" ket="yang akan diperbarui" berkas={fL} lembar={sL} sibuk={sibuk === "lama"}
            onFile={(f) => muat(f, "lama")} onLembar={(i) => { setSL(i); setJL(tebakJudul(fL!.lembar[i])); }} judulRow={jL} onJudul={setJL} />
          <Zona judul="2. File data baru" ket="sumber pembaruan" berkas={fB} lembar={sB} sibuk={sibuk === "baru"}
            onFile={(f) => muat(f, "baru")} onLembar={(i) => { setSB(i); setJB(tebakJudul(fB!.lembar[i])); }} judulRow={jB} onJudul={setJB} />
        </div>

        {lama && (
          <section className="card">
            <h2>3. Pengaturan</h2>
            <p className="lead">Susunan kolom kedua file harus sama (kolom B di file lama = kolom B di file baru). Urutan barisnya boleh berbeda.</p>
            <div className="two">
              <DropCentang label="Kolom kunci / acuan" opsi={opsiKunci} nilai={kunci} onChange={setKunci} kosongTeks="Pilih kolom kunci…" />
              <DropCentang label="Kolom yang ditimpa" opsi={opsiTimpa} nilai={timpaAktif} onChange={setTimpa} kosongTeks="Pilih kolom yang ditimpa…" semua />
            </div>
            <p className="hint">Kolom kunci hanya untuk mencari orang yang sama di kedua file; isinya tidak pernah diubah. Kolom yang tidak dicentang di &ldquo;ditimpa&rdquo; tidak disentuh.</p>

            <div className="fld">
              <span className="lbl-f">Acuan pencocokan baris</span>
              <Seg label="Acuan pencocokan baris" value={acuan} onChange={setAcuan} opsi={[{ v: "isi", l: "Isi kolom kunci" }, { v: "baris", l: "Nomor baris" }]} />
              <p className="hint" style={{ marginTop: 6 }}>
                {acuan === "isi"
                  ? <>Contoh: NIK 1000 di baris 3 file lama dan di baris 7 file baru tetap dicocokkan, lalu kolom yang dicentang di baris 3 diisi dari baris 7.</>
                  : <>Baris 3 file lama hanya dicocokkan dengan baris 3 file baru. Pakai ini hanya jika urutan kedua file persis sama.</>}
              </p>
            </div>
            {acuan === "isi" && kunci.length > 1 && (
              <div className="fld">
                <span className="lbl-f">Jika lebih dari satu kolom kunci</span>
                <Seg label="Mode kunci" value={mode} onChange={setMode} opsi={[{ v: "semua", l: "Semua harus sama" }, { v: "salah", l: "Salah satu sama" }]} />
                <p className="hint" style={{ marginTop: 6 }}>{mode === "semua" ? "Lebih aman: semua kolom kunci harus cocok." : "Hati-hati: dua orang dengan nama sama bisa tertukar jika Nama ikut jadi kunci."}</p>
              </div>
            )}
            <div className="form" style={{ gap: 8 }}>
              <label className="check"><input type="checkbox" className="chk" checked={tambahBaru} onChange={(e) => setTambahBaru(e.target.checked)} />Tambahkan baris yang hanya ada di file baru</label>
              <label className="check"><input type="checkbox" className="chk" checked={warnai} onChange={(e) => setWarnai(e.target.checked)} />Beri warna &amp; catatan nilai lama pada sel yang berubah</label>
              <label className="check"><input type="checkbox" className="chk" checked={log} onChange={(e) => setLog(e.target.checked)} />Buat sheet &ldquo;Log Perubahan&rdquo;</label>
            </div>
          </section>
        )}

        {lama && !baru && <p className="hint" style={{ textAlign: "center" }}>Pilih file data baru untuk melihat hasilnya.</p>}
        {lama && baru && !siap && <div className="warn">Pilih minimal satu kolom kunci.</div>}

        {hasil && lama && baru && (
          <section className="card">
            <div className="row-h">
              <h2>4. Hasil</h2>
              <button className="btn p" disabled={!!sibuk || (!hasil.ubah.length && !hasil.baru.length)} onClick={unduhHasil}>
                <Ikon n="down" s={18} />{sibuk === "unduh" ? "Menyiapkan…" : "Unduh hasil (.xlsx)"}
              </button>
            </div>
            <div className="grid2 grid4">
              <div className="stat gb-ubah"><b>{num(hasil.barisDiubah)}</b><span>baris diperbarui ({num(hasil.ubah.length)} sel)</span></div>
              <div className="stat gb-baru"><b>{num(hasil.baru.length)}</b><span>baris baru ditambahkan</span></div>
              <div className="stat"><b>{num(hasil.tidakAda.length)}</b><span>tidak ada di file baru (tetap)</span></div>
              <div className="stat"><b>{num(hasil.dipertahankan)}</b><span>sel kosong di file baru, isi lama tetap</span></div>
            </div>

            {hasil.bedaJudul.length > 0 && (
              <div className="warn">
                <b>Judul kolom tidak sama.</b> Periksa apakah susunan kolom kedua file memang sama:
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {hasil.bedaJudul.slice(0, 6).map((b) => <li key={b.c}>Kolom {huruf(b.c)}: &ldquo;{b.lama || "kosong"}&rdquo; (lama) vs &ldquo;{b.baru || "kosong"}&rdquo; (baru)</li>)}
                </ul>
              </div>
            )}
            {hasil.gandaBaru.length > 0 && <div className="warn">Ada {num(hasil.gandaBaru.length)} kunci ganda di file baru (contoh: {hasil.gandaBaru.slice(0, 3).join(", ")}). Yang dipakai baris paling bawah.</div>}
            {hasil.gandaLama.length > 0 && <div className="warn">Ada {num(hasil.gandaLama.length)} kunci ganda di file lama (contoh: {hasil.gandaLama.slice(0, 3).join(", ")}). Semua baris itu ikut diperbarui.</div>}
            {hasil.kunciKosong > 0 && <p className="hint">{num(hasil.kunciKosong)} baris file lama tidak punya isi di kolom kunci, jadi dibiarkan.</p>}

            {!hasil.ubah.length && !hasil.baru.length ? (
              <div className="okmsg">Tidak ada yang berubah. Data lama sudah sama dengan data baru untuk kolom yang dipilih.</div>
            ) : (
              <>
                {hasil.ubah.length > 0 && (
                  <>
                    <h3>Perubahan {hasil.ubah.length > 100 && <span className="small mut">(100 pertama dari {num(hasil.ubah.length)})</span>}</h3>
                    <div className="scroll">
                      <table className="t">
                        <thead><tr><th className="n">Baris</th><th>Kunci</th><th>Kolom</th><th>Data lama</th><th>Data baru</th></tr></thead>
                        <tbody>
                          {hasil.ubah.slice(0, 100).map((u, i) => (
                            <tr key={i}>
                              <td className="n">{u.r + 1}</td>
                              <td>{labelKunci(lama, u.r, kunci) || "—"}</td>
                              <td className="nw">{jl(u.c)}</td>
                              <td className="mut">{teks(u.lama) || <i>(kosong)</i>}</td>
                              <td className="gb-sel">{teks(u.baru)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {hasil.baru.length > 0 && (
                  <details className="lanjut">
                    <summary>{num(hasil.baru.length)} baris baru akan ditambahkan di bawah</summary>
                    <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                      {hasil.baru.slice(0, 50).map((r) => <li key={r}>Baris {r + 1} file baru: {labelKunci(baru, r, kunci) || baru.grid[r].map((s) => teks(s)).filter(Boolean).slice(0, 3).join(" · ")}</li>)}
                    </ul>
                  </details>
                )}
              </>
            )}
            {hasil.tidakAda.length > 0 && (
              <details className="lanjut">
                <summary>{num(hasil.tidakAda.length)} baris file lama tidak ada di file baru (dibiarkan)</summary>
                <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                  {hasil.tidakAda.slice(0, 50).map((r) => <li key={r}>Baris {r + 1}: {labelKunci(lama, r, kunci) || "—"}</li>)}
                </ul>
              </details>
            )}
            <p className="hint">Di file hasil: sel yang berubah diberi warna kuning (dengan catatan nilai lama), baris baru hijau. File asli Anda tidak diubah.</p>
          </section>
        )}
      </main>
    </>
  );
}
