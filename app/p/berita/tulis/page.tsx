"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { Kerangka } from "@/components/Loading";
import IsiBerita from "@/components/IsiBerita";
import { useAkun } from "@/components/Akun";
import { sb } from "@/lib/supabase/client";
import { acak } from "@/lib/fmt";
import { unggahFoto } from "@/lib/foto";
import { KAT_BERITA, slugify, waktuLengkap, type Berita, type Blok } from "@/lib/berita";

type Draf = Omit<Berita, "id" | "created_at" | "updated_at" | "dibaca" | "slug"> & { id?: string; slug?: string };

const KOSONG: Draf = { judul: "", kategori: KAT_BERITA[0], ringkas: "", foto: null, foto_ket: "", isi: [{ t: "p", v: "" }], penulis: "", utama: false, terbit: false, terbit_at: null };
const NAMA_BLOK: Record<Blok["t"], string> = { p: "Paragraf", h: "Sub-judul", q: "Kutipan", img: "Foto" };

function Editor() {
  const sp = useSearchParams();
  const router = useRouter();
  const akun = useAkun();
  const id = sp.get("id");
  const [d, setD] = useState<Draf | null>(id ? null : KOSONG);
  const [sibuk, setSibuk] = useState("");
  const [lihat, setLihat] = useState(false);
  const [ubah, setUbah] = useState(false);
  const fotoBlok = useRef<number>(-1);
  const fileBlok = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    sb().from("berita").select("*").eq("id", id).maybeSingle().then(({ data }) => {
      if (!data) { toast("Berita tidak ditemukan."); router.replace("/p/berita"); return; }
      const b = data as Berita;
      setD({ ...b, isi: b.isi?.length ? b.isi : [{ t: "p", v: "" }] });
    });
  }, [id, router]);
  useEffect(() => { if (d && !d.penulis && akun?.nama) setD({ ...d, penulis: akun.nama }); }, [akun, d]);
  useEffect(() => {
    if (!ubah) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [ubah]);

  if (!d) return <main className="page"><Kerangka baris={5} /></main>;

  const ubahD = (f: (x: Draf) => Partial<Draf>) => { setD((x) => (x ? { ...x, ...f(x) } : x)); setUbah(true); };
  const set = (p: Partial<Draf>) => ubahD(() => p);
  const setBlok = (i: number, b: Blok) => ubahD((x) => ({ isi: x.isi.map((y, j) => (j === i ? b : y)) }));
  const hapusBlok = (i: number) => ubahD((x) => ({ isi: x.isi.filter((_, j) => j !== i) }));
  const geser = (i: number, k: number) => ubahD((x) => { const L = [...x.isi]; const j = i + k; if (j < 0 || j >= L.length) return {}; [L[i], L[j]] = [L[j], L[i]]; return { isi: L }; });
  const tambah = (t: Blok["t"]) => {
    if (t === "img") { fotoBlok.current = -1; fileBlok.current?.click(); return; }
    ubahD((x) => ({ isi: [...x.isi, { t, v: "" } as Blok] }));
  };

  async function fotoUtama(f?: File) {
    if (!f) return;
    setSibuk("Mengunggah foto…");
    try { set({ foto: await unggahFoto(f) }); } catch (e) { toast("Foto gagal diunggah: " + (e as Error).message); }
    setSibuk("");
  }
  async function fotoDalam(f?: File) {
    if (!f) return;
    setSibuk("Mengunggah foto…");
    try {
      const src = await unggahFoto(f);
      const i = fotoBlok.current;
      if (i >= 0) ubahD((x) => ({ isi: x.isi.map((y, j) => (j === i ? { t: "img", src, ket: (y as { ket?: string }).ket || "" } : y)) }));
      else ubahD((x) => ({ isi: [...x.isi, { t: "img", src, ket: "" }] }));
    } catch (e) { toast("Foto gagal diunggah: " + (e as Error).message); }
    setSibuk("");
  }

  async function simpan(terbit: boolean) {
    if (!d) return;
    if (!d.judul.trim()) { toast("Isi judul berita."); return; }
    const isi = d.isi.filter((b) => (b.t === "img" ? b.src : b.v.trim()));
    if (terbit && !isi.length) { toast("Isi berita masih kosong."); return; }
    if (terbit && !d.foto && !confirm("Berita belum punya foto utama. Tetap terbitkan?")) return;
    setSibuk(terbit ? "Menerbitkan…" : "Menyimpan…");
    try {
      const row = {
        judul: d.judul.trim(), kategori: d.kategori.trim() || KAT_BERITA[0], ringkas: d.ringkas?.trim() || null,
        foto: d.foto, foto_ket: d.foto_ket?.trim() || null, isi, penulis: d.penulis?.trim() || null,
        utama: d.utama, terbit, terbit_at: terbit ? d.terbit_at || new Date().toISOString() : d.terbit_at,
      };
      if (d.utama && terbit) await sb().from("berita").update({ utama: false }).eq("utama", true).neq("id", d.id || "00000000-0000-0000-0000-000000000000");
      if (d.id) {
        const { error } = await sb().from("berita").update(row).eq("id", d.id);
        if (error) throw error;
      } else {
        const slug = slugify(row.judul) + "-" + acak(4).toLowerCase();
        const { data, error } = await sb().from("berita").insert({ ...row, slug }).select("id,slug").single();
        if (error) throw error;
        setD({ ...d, ...row, id: data.id, slug: data.slug });
      }
      setUbah(false);
      toast(terbit ? "Berita terbit dan bisa dibaca umum." : "Draf disimpan.");
      if (terbit) router.push("/p/berita");
    } catch (e) {
      toast("Gagal: " + (e as Error).message);
    } finally {
      setSibuk("");
    }
  }

  async function tarik() {
    if (!d?.id || !confirm("Tarik berita ini dari halaman umum (jadi draf)?")) return;
    await sb().from("berita").update({ terbit: false }).eq("id", d.id);
    setD({ ...d, terbit: false });
    toast("Berita ditarik, sekarang berstatus draf.");
  }

  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <input ref={fileBlok} type="file" accept="image/*" hidden onChange={(e) => { fotoDalam(e.target.files?.[0]); e.target.value = ""; }} />
      {sibuk && <div className="todo"><span className="spin" /><span className="small">{sibuk}</span></div>}

      <section className="card form">
        <div className="fld"><label className="f" htmlFor="jd">Judul berita</label><textarea id="jd" value={d.judul} onChange={(e) => set({ judul: e.target.value.replace(/\n/g, " ") })} style={{ minHeight: 70, fontSize: 19, fontWeight: 700 }} maxLength={160} placeholder="cth. Pengurus SBTP-FSBI Kawal Perundingan PKB 2026–2028" /></div>
        <div className="two">
          <div className="fld"><label className="f" htmlFor="kt">Kategori</label><input id="kt" list="kat-berita" value={d.kategori} onChange={(e) => set({ kategori: e.target.value })} /><datalist id="kat-berita">{KAT_BERITA.map((k) => <option key={k} value={k} />)}</datalist></div>
          <div className="fld"><label className="f" htmlFor="pn">Penulis</label><input id="pn" value={d.penulis || ""} onChange={(e) => set({ penulis: e.target.value })} /></div>
        </div>

        <div className="fld">
          <span className="f" style={{ fontWeight: 600, fontSize: 13.5 }}>Foto utama</span>
          {d.foto ? (
            <figure style={{ margin: 0, borderRadius: 14, overflow: "hidden", position: "relative" }}>
              <img src={d.foto} alt="" style={{ width: "100%", maxHeight: 320, objectFit: "cover", display: "block" }} />
              <span className="btns" style={{ position: "absolute", right: 8, bottom: 8 }}>
                <label className="btn s" style={{ cursor: "pointer" }}>Ganti<input type="file" accept="image/*" hidden onChange={(e) => { fotoUtama(e.target.files?.[0]); e.target.value = ""; }} /></label>
                <button className="btn s x" onClick={() => set({ foto: null })}>Hapus</button>
              </span>
            </figure>
          ) : (
            <label className="drop" style={{ cursor: "pointer", justifyContent: "center", minHeight: 120 }}>
              <Ikon n="up" /> <span className="small"><b>Pilih foto utama</b><br /><span className="mut">Foto otomatis diperkecil agar ringan</span></span>
              <input type="file" accept="image/*" hidden onChange={(e) => { fotoUtama(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
          {d.foto && <input style={{ marginTop: 8 }} value={d.foto_ket || ""} onChange={(e) => set({ foto_ket: e.target.value })} placeholder="Keterangan foto, cth. Pengurus saat rapat bipartit, 3/12/2026" aria-label="Keterangan foto" />}
        </div>

        <div className="fld"><label className="f" htmlFor="rk">Ringkasan (muncul di daftar & saat dibagikan, opsional)</label><textarea id="rk" value={d.ringkas || ""} onChange={(e) => set({ ringkas: e.target.value })} style={{ minHeight: 64 }} maxLength={260} /></div>
      </section>

      <section className="card form">
        <div className="row-h"><h2>Isi berita</h2><span className="hint">Tulis **kata** untuk huruf tebal</span></div>
        {d.isi.map((b, i) => (
          <div key={i} className="blok">
            <div className="bt">
              <span>{NAMA_BLOK[b.t]}</span>
              <span className="btns" style={{ gap: 4 }}>
                <button className="btn s" onClick={() => geser(i, -1)} aria-label="Naikkan">↑</button>
                <button className="btn s" onClick={() => geser(i, 1)} aria-label="Turunkan">↓</button>
                <button className="btn s x" onClick={() => hapusBlok(i)} aria-label="Hapus bagian">✕</button>
              </span>
            </div>
            {b.t === "img" ? (
              <>
                <img src={b.src} alt="" style={{ width: "100%", borderRadius: 10, maxHeight: 280, objectFit: "cover" }} />
                <input value={b.ket || ""} onChange={(e) => setBlok(i, { ...b, ket: e.target.value })} placeholder="Keterangan foto" aria-label="Keterangan foto" />
                <button className="btn s" onClick={() => { fotoBlok.current = i; fileBlok.current?.click(); }}>Ganti foto</button>
              </>
            ) : (
              <textarea
                value={b.v}
                onChange={(e) => setBlok(i, { ...b, v: b.t === "h" ? e.target.value.replace(/\n/g, " ") : e.target.value })}
                style={b.t === "h" ? { minHeight: 52, fontWeight: 800, fontSize: 18 } : b.t === "q" ? { minHeight: 70, fontStyle: "italic" } : { minHeight: 140, fontSize: 16.5, lineHeight: 1.65 }}
                placeholder={b.t === "p" ? "Tulis paragraf… (tekan Enter dua kali untuk paragraf baru)" : b.t === "h" ? "Sub-judul" : "Kutipan, cth. pernyataan ketua"}
                aria-label={NAMA_BLOK[b.t]}
              />
            )}
          </div>
        ))}
        <div className="tambah-blok" aria-label="Tambah bagian">
          {(["p", "h", "q", "img"] as Blok["t"][]).map((t) => <button key={t} className="btn s" onClick={() => tambah(t)}>+ {NAMA_BLOK[t]}</button>)}
        </div>
      </section>

      <section className="card form">
        <label className="check"><input type="checkbox" className="chk" checked={d.utama} onChange={(e) => set({ utama: e.target.checked })} /> Jadikan berita utama (tampil besar di atas)</label>
        <div className="btns">
          <button className="btn p" disabled={!!sibuk} onClick={() => simpan(true)}>{d.terbit ? "Simpan & perbarui" : "Terbitkan"}</button>
          {!d.terbit && <button className="btn" disabled={!!sibuk} onClick={() => simpan(false)}>Simpan draf</button>}
          <button className="btn" onClick={() => setLihat(!lihat)}>{lihat ? "Tutup pratinjau" : "Pratinjau"}</button>
          {d.terbit && <button className="btn x" onClick={tarik}>Tarik dari umum</button>}
        </div>
        {d.terbit && d.slug && <p className="hint">Terbit {waktuLengkap(d.terbit_at)} · <a href={`/berita/${d.slug}`} target="_blank" rel="noopener">lihat berita</a></p>}
      </section>

      {lihat && (
        <article className="artikel-wrap">
          <span className="kat">{d.kategori}</span>
          <h1>{d.judul || "(judul)"}</h1>
          <div className="byline"><span><b>{d.penulis || "Pengurus SBTP-FSBI"}</b> · SBTP-FSBI</span><span>{waktuLengkap(d.terbit_at || new Date().toISOString())}</span></div>
          {d.foto && <figure className="fotoutama"><img src={d.foto} alt="" />{d.foto_ket && <figcaption>{d.foto_ket}</figcaption>}</figure>}
          <IsiBerita isi={d.isi} />
        </article>
      )}
    </main>
  );
}

export default function TulisBerita() {
  return (
    <>
      <PBand judul="Tulis berita" sub="Berita" />
      <Suspense><Editor /></Suspense>
    </>
  );
}
