"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { ambilPengaturan, simpanPengaturan } from "@/lib/data";
import { catatBacaan, unggahFile, BATAS_FILE } from "@/lib/unggah";
import { lokal, tglID, ukuran } from "@/lib/fmt";
import { Ikon, Sheet, toast } from "./ui";

type Grup = { nama: string; link: string };
type Riw = { id: string; pesan: string; sasaran: string; created_at: string };

export default function BroadcastGrup() {
  const [grup, setGrup] = useState<Grup[]>([]);
  const [pesan, setPesan] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pakaiLink, setPakaiLink] = useState(true);
  const [keBacaan, setKeBacaan] = useState(true);
  const [judul, setJudul] = useState("");
  const [siap, setSiap] = useState<{ teks: string; link: string | null } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [edit, setEdit] = useState<{ i: number; g: Grup } | null>(null);
  const [riw, setRiw] = useState<Riw[]>([]);
  const [muat, setMuat] = useState(true);

  const muatRiw = useCallback(async () => {
    const { data } = await sb().from("broadcast").select("id,pesan,sasaran,created_at").like("sasaran", "Grup WA%").order("created_at", { ascending: false }).limit(15);
    setRiw((data as Riw[]) || []);
  }, []);
  useEffect(() => {
    ambilPengaturan<Grup[]>("grup_wa", []).then((g) => { setGrup(g); setMuat(false); });
    muatRiw();
  }, [muatRiw]);

  async function simpanGrup(L: Grup[]) {
    setGrup(L);
    try { await simpanPengaturan("grup_wa", L); } catch (e) { toast("Gagal menyimpan grup: " + (e as Error).message); }
  }

  function pilihFile(f?: File) {
    if (!f) return;
    if (f.size > BATAS_FILE && pakaiLink) toast("File lebih dari 4 MB: tidak bisa dibuat link, tapi tetap bisa dibagikan langsung.");
    setFile(f);
    if (!judul) setJudul(f.name.replace(/\.[^.]+$/, ""));
    setSiap(null);
  }

  /** Siapkan teks akhir (unggah file dulu bila perlu link). */
  async function siapkan() {
    if (!pesan.trim() && !file) { toast("Tulis pesan atau pilih file dulu."); return null; }
    if (siap) return siap;
    setSibuk(true);
    try {
      let link: string | null = null;
      if (file && pakaiLink && file.size <= BATAS_FILE) {
        const u = await unggahFile(file);
        link = u.url;
        if (keBacaan) await catatBacaan({ kategori: "bacaan", judul: judul || file.name, rin: pesan.trim().slice(0, 300), file, path: u.path });
      }
      const teks = [pesan.trim(), link ? `📎 ${judul || file?.name}: ${link}` : ""].filter(Boolean).join("\n\n");
      const s = { teks, link };
      setSiap(s);
      await sb().from("broadcast").insert({ pesan: teks || `(file) ${file?.name}`, sasaran: "Grup WA" + (grup.length ? ": " + grup.map((g) => g.nama).join(", ") : ""), penerima: [], terkirim: [] });
      muatRiw();
      return s;
    } catch (e) {
      toast("Gagal menyiapkan: " + (e as Error).message);
      return null;
    } finally {
      setSibuk(false);
    }
  }

  /** Buka menu Bagikan HP. Harus dipanggil langsung dari ketukan (tanpa menunggu jaringan). */
  function buka(teks: string) {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    const data: ShareData = { text: teks };
    if (file && nav.canShare?.({ files: [file] })) data.files = [file];
    if (nav.share) {
      nav.share(data).catch((e: Error) => {
        if (e.name === "AbortError") return; // dibatalkan pengguna
        window.open("https://wa.me/?text=" + encodeURIComponent(teks), "_blank", "noopener");
      });
    } else {
      // laptop / browser tanpa menu Bagikan: buka WhatsApp dengan pesan siap kirim
      window.open("https://wa.me/?text=" + encodeURIComponent(teks), "_blank", "noopener");
      if (file && !siap?.link) toast("Browser ini tidak bisa melampirkan file. Aktifkan 'sertakan link file'.");
    }
  }

  const perluUnggah = !!(file && pakaiLink && file.size <= BATAS_FILE);

  function bagikan() {
    if (!pesan.trim() && !file) { toast("Tulis pesan atau pilih file dulu."); return; }
    if (siap) { buka(siap.teks); return; }
    if (!perluUnggah) {
      // langsung buka menu Bagikan, catat riwayat di belakang
      const teks = pesan.trim();
      buka(teks);
      setSiap({ teks, link: null });
      sb().from("broadcast").insert({ pesan: teks || `(file) ${file?.name}`, sasaran: "Grup WA" + (grup.length ? ": " + grup.map((g) => g.nama).join(", ") : ""), penerima: [], terkirim: [] }).then(() => muatRiw());
      return;
    }
    // ada file yang perlu diunggah dulu: setelah selesai, muncul tombol "Bagikan sekarang"
    siapkan().then((s) => s && toast("File siap. Ketuk \u201cBagikan sekarang\u201d."));
  }

  async function salin() {
    const s = await siapkan();
    if (!s) return;
    try { await navigator.clipboard.writeText(s.teks); toast("Pesan disalin. Tempel di grup WhatsApp."); } catch { toast("Browser menolak menyalin."); }
  }

  function baru() {
    setPesan(""); setFile(null); setJudul(""); setSiap(null);
  }

  return (
    <>
      <section className="card form">
        <h2>Pesan untuk grup</h2>
        <div className="fld"><label className="f" htmlFor="pg">Pesan</label><textarea id="pg" value={pesan} onChange={(e) => { setPesan(e.target.value); setSiap(null); }} style={{ minHeight: 140 }} placeholder="Tulis pengumuman untuk grup anggota…" /></div>

        <div className="drop">
          <Ikon n="up" s={20} />
          <div style={{ flex: "1 1 180px" }} className="small">
            {file ? <><b>{file.name}</b><br /><span className="mut">{ukuran(file.size)}</span></> : <span className="mut">Lampirkan foto, PDF, atau dokumen (opsional)</span>}
          </div>
          <label className="btn s" style={{ cursor: "pointer" }}>{file ? "Ganti" : "Pilih file"}<input type="file" hidden onChange={(e) => { pilihFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {file && <button className="btn s x" onClick={() => { setFile(null); setSiap(null); }}>Hapus</button>}
        </div>

        {file && (
          <>
            <label className="check"><input type="checkbox" className="chk" checked={pakaiLink} onChange={(e) => { setPakaiLink(e.target.checked); setSiap(null); }} /> Sertakan juga link file di pesan</label>
            {pakaiLink && (
              <>
                <label className="check" style={{ fontWeight: 500 }}><input type="checkbox" className="chk" checked={keBacaan} onChange={(e) => { setKeBacaan(e.target.checked); setSiap(null); }} /> Tampilkan juga di menu Bacaan</label>
                <div className="fld"><label className="f" htmlFor="jf">Judul file</label><input id="jf" value={judul} onChange={(e) => { setJudul(e.target.value); setSiap(null); }} /></div>
              </>
            )}
          </>
        )}

        <div className="btns">
          <button className="btn wa" onClick={bagikan} disabled={sibuk}>{sibuk ? <span className="spin" /> : <Ikon n="wa" s={18} />}{sibuk ? "Mengunggah file…" : siap ? "Bagikan sekarang" : perluUnggah ? "Unggah & siapkan" : "Bagikan ke grup"}</button>
          <button className="btn" onClick={salin} disabled={sibuk}>Salin pesan</button>
          {siap && <button className="btn" onClick={baru}>Pesan baru</button>}
        </div>
        <p className="hint">Setelah diketuk, menu <b>Bagikan</b> HP muncul → pilih <b>WhatsApp</b> → centang grup-grupnya → ketuk <b>kirim</b>. Bila teks tidak ikut terkirim bersama PDF, kirim ulang pesannya dari tombol grup di bawah.</p>
        {siap?.link && <div className="okmsg small">File sudah diunggah. Link ikut di pesan.</div>}
      </section>

      <section className="card">
        <div className="row-h"><h2>Grup WA anggota</h2><button className="btn s" onClick={() => setEdit({ i: -1, g: { nama: "", link: "" } })}><Ikon n="plus" s={16} />Tambah grup</button></div>
        {muat ? <div className="sk" style={{ height: 60 }} /> : (
          <div className="rows">
            {grup.map((g, i) => (
              <div key={i} className="rowc" style={{ cursor: "default", flexWrap: "wrap" }}>
                <span className="av"><Ikon n="users" s={18} /></span>
                <span style={{ flex: "1 1 140px", minWidth: 0 }}><b style={{ display: "block", fontSize: 14.5 }}>{g.nama}</b><span className="small mut">{g.link ? "link undangan tersimpan" : "belum ada link"}</span></span>
                <span className="btns">
                  <button className="btn s" onClick={salin} disabled={sibuk}>Salin</button>
                  {g.link && <a className="btn s wa" href={g.link} target="_blank" rel="noopener" onClick={() => { if (siap) navigator.clipboard?.writeText(siap.teks).catch(() => {}); }}>Buka grup</a>}
                  <button className="btn s" onClick={() => setEdit({ i, g: { ...g } })} aria-label={`Ubah ${g.nama}`}>Ubah</button>
                </span>
              </div>
            ))}
            {!grup.length && <p className="hint">Belum ada grup. Tambahkan nama grup dan link undangannya (WhatsApp: info grup → Undang lewat link → Salin link).</p>}
          </div>
        )}
        <p className="hint">Tombol <b>Buka grup</b> membuka grup di WhatsApp dan menyalin pesan yang sudah disiapkan: tinggal tempel dan kirim.</p>
      </section>

      <section className="card">
        <h2>Riwayat broadcast grup</h2>
        <div className="rows">
          {riw.map((r) => (
            <div key={r.id} className="rowc" style={{ cursor: "default" }}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.pesan.replace(/\s+/g, " ")}</b><span className="small mut">{tglID(lokal(r.created_at))}</span></span>
              <button className="btn s" onClick={() => { setPesan(r.pesan); setFile(null); setSiap({ teks: r.pesan, link: null }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Kirim ulang</button>
            </div>
          ))}
          {!riw.length && <p className="hint">Belum ada.</p>}
        </div>
      </section>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.i === -1 ? "Tambah grup" : "Ubah grup"}>
        {edit && (
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            const g = { nama: edit.g.nama.trim(), link: edit.g.link.trim() };
            if (!g.nama) { toast("Isi nama grup."); return; }
            if (g.link && !/^https:\/\/chat\.whatsapp\.com\//.test(g.link)) { toast("Link undangan harus diawali https://chat.whatsapp.com/"); return; }
            simpanGrup(edit.i === -1 ? [...grup, g] : grup.map((x, j) => (j === edit.i ? g : x)));
            setEdit(null);
          }}>
            <div className="fld"><label className="f" htmlFor="gn">Nama grup</label><input id="gn" value={edit.g.nama} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, nama: e.target.value } })} placeholder="cth. Anggota MSB sewing" /></div>
            <div className="fld"><label className="f" htmlFor="gl">Link undangan grup</label><input id="gl" value={edit.g.link} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, link: e.target.value } })} placeholder="https://chat.whatsapp.com/…" inputMode="url" /></div>
            <div className="btns">
              <button className="btn p">Simpan</button>
              {edit.i >= 0 && <button type="button" className="btn x" onClick={() => { if (confirm(`Hapus grup ${edit.g.nama} dari daftar?`)) { simpanGrup(grup.filter((_, j) => j !== edit.i)); setEdit(null); } }}>Hapus</button>}
            </div>
          </form>
        )}
      </Sheet>
    </>
  );
}
