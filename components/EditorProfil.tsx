"use client";

import { useEffect, useRef, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { simpanPengaturan } from "@/lib/data";
import { lengkapiProfil, type Profil } from "@/lib/profil";
import { resizeImage } from "@/lib/fmt";
import { toast } from "./ui";

type Status = "diam" | "tunggu" | "simpan" | "ok" | "gagal";

export default function EditorProfil() {
  const [p, setP] = useState<Profil>(lengkapiProfil());
  const [siap, setSiap] = useState(false);
  const [status, setStatus] = useState<Status>("diam");
  const [galat, setGalat] = useState("");
  const [jam, setJam] = useState("");
  const [yakin, setYakin] = useState<string | null>(null);
  const kotor = useRef(false);
  const pRef = useRef(p);
  pRef.current = p;

  useEffect(() => {
    sb().from("pengaturan").select("v").eq("k", "profil").maybeSingle().then(({ data }) => {
      if (data?.v) setP(lengkapiProfil(data.v as Partial<Profil>));
      setSiap(true);
    });
  }, []);

  // simpan otomatis 0,9 detik setelah perubahan terakhir
  useEffect(() => {
    if (!kotor.current) return;
    const t = setTimeout(() => { void simpan(); }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  // ingatkan bila halaman ditutup sebelum tersimpan
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (status === "tunggu" || status === "simpan" || status === "gagal") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [status]);

  const ubahP = (f: (x: Profil) => Profil) => { kotor.current = true; setStatus("tunggu"); setP(f); };
  const set = <K extends keyof Profil>(k: K, v: Profil[K]) => ubahP((x) => ({ ...x, [k]: v }));
  const ubahArr = <K extends "pengurus" | "capaian" | "umsk">(k: K, i: number, patch: Partial<Profil[K][number]>) =>
    ubahP((x) => ({ ...x, [k]: (x[k] as object[]).map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const hapus = (k: "pengurus" | "capaian" | "umsk", i: number) => {
    const kunci = `${k}-${i}`;
    if (yakin !== kunci) { setYakin(kunci); setTimeout(() => setYakin((y) => (y === kunci ? null : y)), 3500); return; }
    setYakin(null);
    ubahP((x) => ({ ...x, [k]: (x[k] as object[]).filter((_, j) => j !== i) }));
    toast(k === "pengurus" ? "Pengurus dihapus, tersimpan otomatis" : "Dihapus, tersimpan otomatis");
  };
  const tombolHapus = (k: "pengurus" | "capaian" | "umsk", i: number, teks = "Hapus") => (yakin === `${k}-${i}` ? "Yakin hapus?" : teks);
  const geser = (i: number, d: number) => ubahP((x) => { const L = [...x.pengurus]; const j = i + d; if (j < 0 || j >= L.length) return x; [L[i], L[j]] = [L[j], L[i]]; return { ...x, pengurus: L }; });

  async function simpan() {
    kotor.current = false;
    setStatus("simpan");
    const x = pRef.current;
    const v = { ...x, capaian: x.capaian.map((c) => ({ ...c, poin: c.poin.map((y) => y.trim()).filter(Boolean) })) };
    try {
      await simpanPengaturan("profil", v);
      setGalat("");
      setJam(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
      if (!kotor.current) setStatus("ok");
    } catch (e) {
      kotor.current = true;
      setGalat((e as Error).message || "periksa koneksi internet");
      setStatus("gagal");
    }
  }

  if (!siap) return <section className="card"><h2>Profil serikat</h2><p className="hint"><span className="spin" /> Memuat profil…</p></section>;

  return (
    <section className="card form">
      <h2>Profil serikat (beranda, layar kedua)</h2>
      <div className={"simpan-st " + status} role="status" aria-live="polite">
        {status === "simpan" || status === "tunggu" ? <><span className="spin" />Menyimpan perubahan…</>
          : status === "gagal" ? <><span>Gagal menyimpan: {galat}</span><button type="button" className="btn s" onClick={() => void simpan()}>Coba lagi</button></>
          : status === "ok" ? <>✓ Tersimpan{jam ? ` pukul ${jam}` : ""} · sudah tampil di beranda</>
          : <>Setiap perubahan tersimpan otomatis.</>}
      </div>
      <div className="two">
        <div className="fld"><label className="f" htmlFor="pr-tgl">Tanggal berdiri</label><input id="pr-tgl" type="date" value={p.dibentuk} onChange={(e) => set("dibentuk", e.target.value)} /></div>
        <div className="fld"><label className="f" htmlFor="pr-pb">Jumlah anggota pembentuk</label><input id="pr-pb" inputMode="numeric" value={p.pembentuk} onChange={(e) => set("pembentuk", e.target.value)} /></div>
        <div className="fld"><label className="f" htmlFor="pr-per">Periode pengurus</label><input id="pr-per" value={p.periode} onChange={(e) => set("periode", e.target.value)} /></div>
        <div className="fld"><label className="f" htmlFor="pr-tt">TikTok (tanpa @)</label><input id="pr-tt" value={p.tiktok} onChange={(e) => set("tiktok", e.target.value)} /></div>
      </div>
      <div className="fld"><label className="f" htmlFor="pr-visi">Visi (kosongkan bila belum ada)</label><textarea id="pr-visi" value={p.visi} onChange={(e) => set("visi", e.target.value)} style={{ minHeight: 70 }} /></div>
      <div className="fld"><label className="f" htmlFor="pr-misi">Misi (satu per baris)</label><textarea id="pr-misi" value={p.misi} onChange={(e) => set("misi", e.target.value)} style={{ minHeight: 90 }} /></div>

      <h3>Pengurus</h3>
      <div className="rows">
        {p.pengurus.map((x, i) => (
          <div key={i} className="rowc" style={{ cursor: "default", alignItems: "flex-start", flexWrap: "wrap" }}>
            <label style={{ cursor: "pointer", flex: "none" }} title="Ganti foto">
              {x.foto ? <img src={x.foto} alt="" style={{ width: 48, height: 64, objectFit: "cover", borderRadius: 8 }} /> : <span style={{ display: "grid", placeItems: "center", width: 48, height: 64, borderRadius: 8, background: "var(--line)", fontSize: 11 }}>Foto</span>}
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) ubahArr("pengurus", i, { foto: await resizeImage(f, 240, 320) }); e.target.value = ""; }} />
            </label>
            <div style={{ flex: "1 1 180px", display: "grid", gap: 6 }}>
              <input aria-label="Jabatan" value={x.jabatan} onChange={(e) => ubahArr("pengurus", i, { jabatan: e.target.value })} />
              <input aria-label="Nama" value={x.nama} onChange={(e) => ubahArr("pengurus", i, { nama: e.target.value })} />
            </div>
            <div className="btns" style={{ flexDirection: "column", gap: 4 }}>
              <button type="button" className="btn s" onClick={() => geser(i, -1)} aria-label="Naikkan">↑</button>
              <button type="button" className="btn s" onClick={() => geser(i, 1)} aria-label="Turunkan">↓</button>
              <button type="button" className={"btn s" + (yakin === `pengurus-${i}` ? " p" : " x")} onClick={() => hapus("pengurus", i)} aria-label={`Hapus ${x.nama || "pengurus"}`}>{tombolHapus("pengurus", i)}</button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="btn s" onClick={() => set("pengurus", [...p.pengurus, { jabatan: "", nama: "" }])}>+ Tambah pengurus</button>
      <p className="hint">Dua orang teratas tampil besar (Ketua dan Wakil). Ketuk foto untuk menggantinya. Pengurus dengan jabatan yang sama dikelompokkan.</p>

      <h3>Hasil perjuangan</h3>
      {p.capaian.map((c, i) => (
        <div key={i} className="todo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <input aria-label="Judul" value={c.judul} onChange={(e) => ubahArr("capaian", i, { judul: e.target.value })} />
          <textarea aria-label="Penjelasan" value={c.ringkas} onChange={(e) => ubahArr("capaian", i, { ringkas: e.target.value })} style={{ minHeight: 70 }} />
          <textarea aria-label="Poin (satu per baris)" placeholder="Poin, satu per baris" value={c.poin.join("\n")} onChange={(e) => ubahArr("capaian", i, { poin: e.target.value.split("\n") })} style={{ minHeight: 60 }} />
          <button type="button" className={"btn s" + (yakin === `capaian-${i}` ? " p" : " x")} style={{ alignSelf: "flex-start" }} onClick={() => hapus("capaian", i)}>{tombolHapus("capaian", i)}</button>
        </div>
      ))}
      <button type="button" className="btn s" onClick={() => set("capaian", [...p.capaian, { judul: "", ringkas: "", poin: [] }])}>+ Tambah hasil perjuangan</button>

      <h3>UMSK</h3>
      <input aria-label="Judul UMSK" value={p.umskJudul} onChange={(e) => set("umskJudul", e.target.value)} />
      <textarea aria-label="Cerita UMSK" value={p.umskRingkas} onChange={(e) => set("umskRingkas", e.target.value)} style={{ minHeight: 80 }} />
      {p.umsk.map((u, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "70px 1fr 1fr auto", gap: 6 }}>
          <input aria-label="Tahun" value={u.tahun} onChange={(e) => ubahArr("umsk", i, { tahun: e.target.value })} />
          <input aria-label="Nilai" value={u.nilai} onChange={(e) => ubahArr("umsk", i, { nilai: e.target.value })} />
          <input aria-label="Keterangan" value={u.ket} placeholder="Keterangan" onChange={(e) => ubahArr("umsk", i, { ket: e.target.value })} />
          <button type="button" className={"btn s" + (yakin === `umsk-${i}` ? " p" : " x")} onClick={() => hapus("umsk", i)} aria-label="Hapus baris">{tombolHapus("umsk", i, "✕")}</button>
        </div>
      ))}
      <button type="button" className="btn s" onClick={() => set("umsk", [...p.umsk, { tahun: "", nilai: "", ket: "" }])}>+ Tambah tahun</button>

      <button type="button" className="btn p" disabled={status === "simpan"} onClick={() => void simpan()}>{status === "simpan" ? <><span className="spin" />Menyimpan…</> : "Simpan sekarang"}</button>
    </section>
  );
}
