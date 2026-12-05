"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon, Sheet, toast } from "@/components/ui";
import { Seg, BalikAlat } from "@/components/Alat";
import { acak } from "@/lib/fmt";
import { MUTU, SUDUT_PENUH, dekode, olah, putar, siapkanSumber, sudutPenuh, type Atur, type Filter, type Mutu, type Titik } from "@/lib/gambar";
import { kirimPdf, pdfFoto, siapkanPdf, unduhPdf, type Arah, type Kertas } from "@/lib/pdf";

type Hasil = { data: string; w: number; h: number; thumb: string };
type Hal = { id: string; atur: Atur; out?: Hasil; sibuk: boolean };
const FILTER: { v: Filter; l: string }[] = [{ v: "asli", l: "Asli" }, { v: "dokumen", l: "Dokumen" }, { v: "hp", l: "Hitam-putih" }, { v: "abu", l: "Abu-abu" }];
const ukuranTeks = (b: number) => (b > 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const tglNama = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };

export default function FotoKePdf() {
  const [hal, setHal] = useState<Hal[]>([]);
  const [memuat, setMemuat] = useState(0);
  const [mutu, setMutu] = useState<Mutu>("sedang");
  const [kertas, setKertas] = useState<Kertas>("a4");
  const [arah, setArah] = useState<Arah>("otomatis");
  const [margin, setMargin] = useState(0);
  const [filterSemua, setFilterSemua] = useState<Filter | "campur">("asli");
  const [nama, setNama] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [yakin, setYakin] = useState<string | null>(null);
  const sumber = useRef(new Map<string, Blob>());
  const versi = useRef(new Map<string, number>());
  const mutuRef = useRef(mutu);
  mutuRef.current = mutu;

  useEffect(() => { void siapkanPdf(); }, []);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (hal.length) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [hal.length]);

  const proses = useCallback(async (id: string, atur: Atur) => {
    const b = sumber.current.get(id);
    if (!b) return;
    const v = (versi.current.get(id) || 0) + 1;
    versi.current.set(id, v);
    setHal((L) => L.map((h) => (h.id === id ? { ...h, atur, sibuk: true } : h)));
    await new Promise((r) => setTimeout(r, 16));
    try {
      const out = await olah(b, atur, mutuRef.current);
      if (versi.current.get(id) !== v) return;
      setHal((L) => L.map((h) => (h.id === id ? { ...h, out, sibuk: false } : h)));
    } catch {
      setHal((L) => L.map((h) => (h.id === id ? { ...h, sibuk: false } : h)));
      toast("Satu foto gagal diproses.");
    }
  }, []);

  async function tambah(files: FileList | null) {
    const L = Array.from(files || []);
    if (!L.length) return;
    setMemuat((n) => n + L.length);
    for (const f of L) {
      try {
        const s = await siapkanSumber(f);
        const id = acak(8);
        sumber.current.set(id, s.blob);
        const atur: Atur = { rot: 0, tilt: 0, sudut: SUDUT_PENUH, filter: filterSemua === "campur" ? "asli" : filterSemua };
        setHal((x) => [...x, { id, atur, sibuk: true }]);
        await proses(id, atur);
      } catch {
        toast(/heic|heif/i.test(f.name) ? `${f.name}: format HEIC belum didukung, ubah kamera ke JPG.` : `${f.name} tidak bisa dibaca.`);
      }
      setMemuat((n) => n - 1);
    }
  }
  async function prosesUlangSemua(L: Hal[], ubah?: (a: Atur) => Atur) {
    for (const h of L) await proses(h.id, ubah ? ubah(h.atur) : h.atur);
  }
  function geser(i: number, d: number) {
    setHal((L) => { const j = i + d; if (j < 0 || j >= L.length) return L; const n = [...L]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  }
  function hapus(id: string) {
    if (yakin !== id) { setYakin(id); setTimeout(() => setYakin((y) => (y === id ? null : y)), 3000); return; }
    setYakin(null);
    sumber.current.delete(id);
    setHal((L) => L.filter((h) => h.id !== id));
  }
  function mulaiBaru() {
    if (yakin !== "semua") { setYakin("semua"); setTimeout(() => setYakin((y) => (y === "semua" ? null : y)), 3000); return; }
    setYakin(null);
    sumber.current.clear();
    setHal([]);
    setNama("");
  }

  const siap = hal.length > 0 && hal.every((h) => h.out && !h.sibuk) && memuat === 0;
  const besar = hal.reduce((x, h) => x + (h.out ? h.out.data.length * 0.75 : 0), 0) + 2000 * hal.length;
  const namaFile = (nama.trim() || `Dokumen-SBTP-${tglNama()}`).replace(/[^\p{L}\p{N} ._-]+/gu, "-").replace(/\s+/g, " ").slice(0, 80) + ".pdf";
  function buat() {
    return pdfFoto(hal.map((h) => h.out as Hasil), { kertas, arah, margin });
  }
  function kirim() {
    if (!siap) return;
    try {
      const cara = kirimPdf(buat(), namaFile, `${namaFile.replace(/\.pdf$/, "")} (${hal.length} halaman)`);
      if (cara === "unduh") toast("PDF terunduh. Lampirkan file itu di WhatsApp.");
    } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }
  function unduh() {
    if (!siap) return;
    try { unduhPdf(buat(), namaFile); toast("PDF terunduh"); } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }

  const dipilih = hal.find((h) => h.id === edit) || null;
  const pilihFoto = (kamera: boolean, label: string, kelas: string) => (
    <label className={kelas}>
      <Ikon n={kamera ? "user" : "up"} s={20} />{label}
      <input type="file" accept="image/*" {...(kamera ? { capture: "environment" as const } : { multiple: true })} hidden onChange={(e) => { void tambah(e.target.files); e.target.value = ""; }} />
    </label>
  );

  return (
    <>
      <Band>
        <div className="hero">
          <BalikAlat />
          <h1>Foto ke PDF</h1>
          <p>Gabungkan foto dokumen jadi satu PDF rapi seperti hasil scan. Foto diproses di HP Anda, tidak diunggah ke mana pun.</p>
        </div>
      </Band>
      <main className="page">
        {hal.length === 0 && memuat === 0 ? (
          <section className="card fp-awal">
            <div className="fp-ajak">
              {pilihFoto(true, "Ambil foto", "btn p fp-besar")}
              {pilihFoto(false, "Pilih dari galeri", "btn fp-besar")}
            </div>
            <ul className="small fp-tips">
              <li>Letakkan kertas di permukaan gelap dan rata, dengan cahaya cukup.</li>
              <li>Foto dari atas. Kalau miring, nanti bisa diluruskan dengan potong 4 sudut.</li>
              <li>Pilih filter <b>Dokumen</b> atau <b>Hitam-putih</b> agar hasilnya seperti scan.</li>
            </ul>
          </section>
        ) : (
          <div className="ps-wrap">
            <section className="card">
              <div className="row-h"><h2>Halaman ({hal.length})</h2>{memuat > 0 && <span className="hint"><span className="spin" /> Memuat {memuat} foto…</span>}</div>
              <div className="fp-grid">
                {hal.map((h, i) => (
                  <div key={h.id} className="fp-hal">
                    <button className="fp-thumb" onClick={() => setEdit(h.id)} aria-label={`Atur halaman ${i + 1}`}>
                      {h.out ? <img src={h.out.thumb} alt={`Halaman ${i + 1}`} /> : <span className="spin" />}
                      {h.sibuk && h.out && <span className="fp-proses"><span className="spin" /></span>}
                      <span className="fp-no">{i + 1}</span>
                    </button>
                    <div className="fp-aksi">
                      <button className="btn s" disabled={i === 0} onClick={() => geser(i, -1)} aria-label="Pindah ke depan"><Ikon n="left" s={16} /></button>
                      <button className="btn s" onClick={() => setEdit(h.id)} aria-label={`Atur halaman ${i + 1}`} title="Atur"><Ikon n="gear" s={16} /></button>
                      <button className="btn s" disabled={i === hal.length - 1} onClick={() => geser(i, 1)} aria-label="Pindah ke belakang"><Ikon n="right" s={16} /></button>
                      <button className={"btn s" + (yakin === h.id ? " p" : " x")} onClick={() => hapus(h.id)} aria-label="Hapus halaman">{yakin === h.id ? "Yakin?" : <Ikon n="trash" s={16} />}</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="btns">
                {pilihFoto(true, "Tambah dari kamera", "btn s")}
                {pilihFoto(false, "Tambah dari galeri", "btn s")}
              </div>
            </section>

            <aside className="ps-side">
              <section className="card form">
                <h2>Pengaturan PDF</h2>
                <div className="fld">
                  <span className="f lbl-f">Filter semua halaman</span>
                  <Seg label="Filter" value={filterSemua} onChange={(f) => { setFilterSemua(f); if (f !== "campur") void prosesUlangSemua(hal, (a) => ({ ...a, filter: f })); }} opsi={FILTER} />
                </div>
                <div className="fld">
                  <span className="f lbl-f">Ukuran kertas</span>
                  <Seg label="Kertas" value={kertas} onChange={setKertas} opsi={[{ v: "a4", l: "A4" }, { v: "f4", l: "F4/Folio" }, { v: "foto", l: "Ikut foto" }]} />
                </div>
                {kertas !== "foto" && (
                  <div className="fld">
                    <span className="f lbl-f">Arah halaman</span>
                    <Seg label="Arah" value={arah} onChange={setArah} opsi={[{ v: "otomatis", l: "Otomatis" }, { v: "tegak", l: "Tegak" }, { v: "datar", l: "Mendatar" }]} />
                  </div>
                )}
                <div className="fld">
                  <span className="f lbl-f">Margin</span>
                  <Seg label="Margin" value={margin} onChange={setMargin} opsi={[{ v: 0, l: "Tanpa" }, { v: 8, l: "Kecil" }, { v: 15, l: "Sedang" }]} />
                </div>
                <div className="fld">
                  <span className="f lbl-f">Ukuran file</span>
                  <Seg label="Mutu" value={mutu} onChange={(m) => { setMutu(m); mutuRef.current = m; void prosesUlangSemua(hal); }} opsi={(Object.keys(MUTU) as Mutu[]).map((k) => ({ v: k, l: MUTU[k].l }))} />
                  <p className="hint" style={{ marginTop: 6 }}>Perkiraan ukuran PDF: <b>{siap ? ukuranTeks(besar) : "menghitung…"}</b>. Pilih Kecil agar cepat terkirim lewat WhatsApp.</p>
                </div>
                <div className="fld">
                  <label className="f" htmlFor="nama">Nama file</label>
                  <input id="nama" value={nama} maxLength={80} onChange={(e) => setNama(e.target.value)} placeholder={`Dokumen-SBTP-${tglNama()}`} />
                </div>
                <div className="btns">
                  <button className="btn wa" disabled={!siap} onClick={kirim}><Ikon n="wa" s={18} />Kirim PDF</button>
                  <button className="btn" disabled={!siap} onClick={unduh}><Ikon n="down" s={18} />Unduh PDF</button>
                </div>
                {!siap && hal.length > 0 && <p className="hint"><span className="spin" /> Menyiapkan halaman…</p>}
                <button className={"btn s" + (yakin === "semua" ? " p" : " x")} onClick={mulaiBaru}><Ikon n="trash" s={16} />{yakin === "semua" ? "Yakin hapus semua?" : "Mulai baru"}</button>
              </section>
            </aside>
          </div>
        )}
      </main>
      <NavPublik />

      <Sheet lebar open={!!dipilih} onClose={() => setEdit(null)} title={dipilih ? `Atur halaman ${hal.findIndex((h) => h.id === dipilih.id) + 1}` : ""}>
        {dipilih && (
          <EditorHal
            key={dipilih.id}
            blob={sumber.current.get(dipilih.id) as Blob}
            atur={dipilih.atur}
            mutu={mutu}
            onBatal={() => setEdit(null)}
            onSimpan={(a) => { setEdit(null); if (a.filter !== filterSemua) setFilterSemua("campur"); void proses(dipilih.id, a); }}
          />
        )}
      </Sheet>
    </>
  );
}

function EditorHal({ blob, atur, mutu, onSimpan, onBatal }: { blob: Blob; atur: Atur; mutu: Mutu; onSimpan: (a: Atur) => void; onBatal: () => void }) {
  const [a, setA] = useState<Atur>(atur);
  const [mode, setMode] = useState<"potong" | "hasil">("potong");
  const [dasar, setDasar] = useState<HTMLCanvasElement | null>(null);
  const [lihat, setLihat] = useState("");
  const [tarik, setTarik] = useState<number | null>(null);
  const kecil = useRef<HTMLCanvasElement | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  // sumber kecil untuk pratinjau cepat
  useEffect(() => {
    let batal = false;
    (async () => {
      const bmp = await dekode(blob);
      const k = Math.min(1, 1100 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const x = c.getContext("2d") as CanvasRenderingContext2D;
      x.imageSmoothingQuality = "high";
      x.drawImage(bmp, 0, 0, c.width, c.height);
      if (!batal) { kecil.current = c; setDasar(putar(c, a.rot + a.tilt)); }
    })();
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob]);
  useEffect(() => { if (kecil.current) setDasar(putar(kecil.current, a.rot + a.tilt)); }, [a.rot, a.tilt]);
  useEffect(() => {
    if (!dasar || !cv.current) return;
    cv.current.width = dasar.width; cv.current.height = dasar.height;
    (cv.current.getContext("2d") as CanvasRenderingContext2D).drawImage(dasar, 0, 0);
  }, [dasar, mode]);
  useEffect(() => {
    if (mode !== "hasil") return;
    let batal = false;
    setLihat("");
    olah(blob, a, mutu, 1000).then((r) => { if (!batal) setLihat(r.data); });
    return () => { batal = true; };
  }, [mode, a, blob, mutu]);

  const W = dasar?.width || 1, H = dasar?.height || 1;
  const set = (p: Partial<Atur>) => setA((x) => ({ ...x, ...p }));
  const putar90 = (d: number) => set({ rot: (a.rot + d + 360) % 360, sudut: SUDUT_PENUH });
  function gerak(e: React.PointerEvent) {
    if (tarik === null || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const t: Titik = { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
    setA((x) => ({ ...x, sudut: x.sudut.map((s, i) => (i === tarik ? t : s)) }));
  }
  const rHandle = Math.max(W, H) * 0.028;
  const poly = a.sudut.map((t) => `${t.x * W},${t.y * H}`).join(" ");

  return (
    <div className="form fp-editor">
      <div className="ed-mode"><Seg label="Tampilan" value={mode} onChange={setMode} opsi={[{ v: "potong", l: "Potong & luruskan" }, { v: "hasil", l: "Lihat hasil" }]} /></div>
      <div className="fp-kanvas">
        {mode === "potong" ? (
          dasar ? (
            <div className="fp-bidang" style={{ aspectRatio: `${W} / ${H}` }}>
              <canvas ref={cv} />
              <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={gerak} onPointerUp={() => setTarik(null)} onPointerCancel={() => setTarik(null)}>
                {[1, 2, 3, 4, 5].map((n) => <line key={"v" + n} x1={(W * n) / 6} y1={0} x2={(W * n) / 6} y2={H} className="fp-grid-l" />)}
                {[1, 2, 3, 4, 5].map((n) => <line key={"h" + n} x1={0} y1={(H * n) / 6} x2={W} y2={(H * n) / 6} className="fp-grid-l" />)}
                <path d={`M0,0H${W}V${H}H0Z M${poly.replace(/ /g, " L")}Z`} className="fp-luar" fillRule="evenodd" />
                <polygon points={poly} className="fp-poly" />
                {a.sudut.map((t, i) => (
                  <circle key={i} cx={t.x * W} cy={t.y * H} r={rHandle} className={"fp-titik" + (tarik === i ? " aktif" : "")}
                    onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); svg.current?.setPointerCapture(e.pointerId); setTarik(i); }} />
                ))}
              </svg>
            </div>
          ) : <span className="spin" />
        ) : lihat ? <img src={lihat} alt="Pratinjau hasil" className="fp-lihat" /> : <span className="hint"><span className="spin" /> Memproses…</span>}
      </div>
      <p className="hint ed-hint" style={{ textAlign: "center", marginTop: -4 }}>{mode === "potong" ? "Seret 4 titik bulat ke sudut kertas. Garis bantu menolong meluruskan." : "Begini hasilnya di PDF."}</p>

      <div className="fld ed-miring">
        <span className="f lbl-f">Kemiringan: <b>{a.tilt.toFixed(1).replace(".", ",")}°</b></span>
        <div className="fp-miring">
          <button type="button" className="btn s" onClick={() => set({ tilt: Math.max(-20, +(a.tilt - 0.5).toFixed(1)) })} aria-label="Miring ke kiri 0,5 derajat">−</button>
          <input type="range" min={-20} max={20} step={0.5} value={a.tilt} onChange={(e) => set({ tilt: +e.target.value })} aria-label="Kemiringan" />
          <button type="button" className="btn s" onClick={() => set({ tilt: Math.min(20, +(a.tilt + 0.5).toFixed(1)) })} aria-label="Miring ke kanan 0,5 derajat">+</button>
        </div>
      </div>
      <div className="btns ed-putar">
        <button type="button" className="btn s" onClick={() => putar90(-90)}>⟲ Putar kiri</button>
        <button type="button" className="btn s" onClick={() => putar90(90)}>⟳ Putar kanan</button>
        <button type="button" className="btn s" disabled={sudutPenuh(a.sudut) && a.tilt === 0} onClick={() => set({ sudut: SUDUT_PENUH, tilt: 0 })}>Reset potong</button>
      </div>
      <div className="fld ed-filter">
        <span className="f lbl-f">Filter</span>
        <Seg label="Filter halaman" value={a.filter} onChange={(f) => set({ filter: f })} opsi={FILTER} />
      </div>
      <div className="btns ed-simpan">
        <button type="button" className="btn p" onClick={() => onSimpan(a)}>Simpan</button>
        <button type="button" className="btn" onClick={onBatal}>Batal</button>
      </div>
    </div>
  );
}
