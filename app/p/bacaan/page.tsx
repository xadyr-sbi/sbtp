"use client";

import { useCallback, useEffect, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import Link from "next/link";
import { Ikon, toast } from "@/components/ui";
import { DaftarBacaan } from "@/components/DaftarBacaan";
import { sb } from "@/lib/supabase/client";
import { acak, today } from "@/lib/fmt";
import type { Bacaan } from "@/lib/types";

export default function HalBacaanP() {
  const [L, setL] = useState<Bacaan[]>([]);
  const [kat, setKat] = useState<"bacaan" | "keuangan">("bacaan");
  const [khusus, setKhusus] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [privatSiap, setPrivatSiap] = useState<boolean | null>(null);

  const muat = useCallback(async () => {
    const { data } = await sb().from("bacaan").select("*").order("created_at", { ascending: false });
    setL((data as Bacaan[]) || []);
  }, []);
  useEffect(() => {
    muat();
    sb().from("bacaan").select("wadah").limit(1).then(({ error }) => setPrivatSiap(!error));
  }, [muat]);
  const privatPilih = kat === "keuangan" || (kat === "bacaan" && khusus);
  const privatTertunda = privatPilih && privatSiap === false;

  async function tambah(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const judul = String(f.get("judul") || "").trim(), rin = String(f.get("rin") || "").trim();
    const isi = kat === "bacaan" ? String(f.get("isi") || "").trim() : "";
    let url = String(f.get("url") || "").trim();
    const file = f.get("file") as File | null;
    const ada = file && file.size > 0;
    if (!judul) { toast("Isi judul."); return; }
    if (!isi && !ada && !url) { toast(kat === "bacaan" ? "Tulis isi bacaan, pilih file, atau masukkan tautan." : "Pilih file atau isi link."); return; }
    if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
    if (privatPilih && privatSiap === false) { toast("Pasang dulu pembaruan database di Pengaturan."); return; }
    if (ada && file!.size > 4 * 1024 * 1024) { toast("File maksimal 4 MB. Untuk file lebih besar, simpan di Google Drive lalu tempel link-nya."); return; }
    const wadah = privatPilih && privatSiap ? "keuangan" : "baca";
    setSibuk(true);
    try {
      let path: string | null = null;
      if (ada) {
        path = Date.now().toString(36) + acak(5).toLowerCase() + ((file!.name.match(/\.[a-z0-9]{1,8}$/i) || [""])[0].toLowerCase());
        const { error } = await sb().storage.from(wadah).upload(path, file!, { contentType: file!.type || "application/octet-stream", upsert: false });
        if (error) throw error;
      }
      const { error } = await sb().from("bacaan").insert({
        kategori: kat, judul, ...(isi ? { isi } : {}), rin: rin || null, url: url || null, tgl: today(), khusus: kat === "bacaan" && khusus, ...(privatSiap ? { wadah } : {}),
        file_path: path, file_name: ada ? file!.name : null, file_size: ada ? file!.size : null, file_type: ada ? file!.type : null,
      });
      if (error) throw error;
      form.reset();
      toast(privatPilih ? "Diterbitkan khusus yang login." : "Bacaan ditambahkan untuk umum.");
      muat();
    } catch (x) {
      toast("Gagal menambahkan: " + (x as Error).message);
    } finally {
      setSibuk(false);
    }
  }

  async function hapus(b: Bacaan) {
    if (!confirm(`Hapus "${b.judul}"${b.file_path ? " beserta filenya" : ""}?`)) return;
    const { error } = await sb().from("bacaan").delete().eq("id", b.id);
    if (error) { toast(error.message); return; }
    if (b.file_path) await sb().storage.from(b.wadah === "keuangan" ? "keuangan" : "baca").remove([b.file_path]);
    muat();
  }

  return (
    <>
      <PBand judul="Bacaan & laporan keuangan" sub="Laporan keuangan khusus yang login" />
      <main className="page">
        <div className="cols">
          <form className="card form" onSubmit={tambah} autoComplete="off">
            <h2>Tambah</h2>
            <div className="chips" role="tablist">
              <button type="button" role="tab" aria-selected={kat === "bacaan"} className={"chip" + (kat === "bacaan" ? " on" : "")} onClick={() => setKat("bacaan")}>Bacaan</button>
              <button type="button" role="tab" aria-selected={kat === "keuangan"} className={"chip" + (kat === "keuangan" ? " on" : "")} onClick={() => setKat("keuangan")}>Laporan keuangan</button>
            </div>
            {kat === "bacaan" && (
              <label className="todo" style={{ cursor: "pointer", gap: 10 }}>
                <input type="checkbox" checked={khusus} onChange={(e) => setKhusus(e.target.checked)} style={{ width: 18, height: 18 }} />
                <span className="small"><b>Khusus anggota</b> (mis. PKB) — hanya tampil &amp; bisa dibuka oleh yang login.</span>
              </label>
            )}
            {privatPilih && (privatTertunda
              ? <div className="err">Agar hanya bisa dibuka yang login, pasang dulu pembaruan database: <Link href="/p/pengaturan#database">Pengaturan › Perbarui database</Link>.</div>
              : <div className="todo"><Ikon n="lock" s={18} /><span className="small">Hanya bisa dilihat &amp; dibuka oleh anggota &amp; pengurus yang login. Link file tidak bisa disebar ke luar.</span></div>)}
            <div className="fld"><label className="f" htmlFor="judul">Judul *</label><input id="judul" name="judul" maxLength={200} placeholder={kat === "keuangan" ? "cth. Laporan keuangan November 2026" : ""} /></div>
            <div className="fld"><label className="f" htmlFor="rin">Ringkasan</label><textarea id="rin" name="rin" maxLength={3000} style={{ minHeight: 80 }} /></div>
            <div hidden={kat !== "bacaan"}>
              <div className="fld">
                <label className="f" htmlFor="isi">Isi Bacaan</label>
                <textarea id="isi" name="isi" rows={9} disabled={kat !== "bacaan"}
                  placeholder="Tulis atau tempel artikel di sini…" aria-describedby="info-isi"
                  style={{ minHeight: 210, lineHeight: 1.65, resize: "vertical" }} />
                <small id="info-isi" className="hint">Jika sudah menulis isi bacaan, file dan tautan boleh dikosongkan.</small>
              </div>
            </div>
            <div className="fld"><label className="f" htmlFor="file">File (PDF, gambar, Word — maks. 4 MB)</label><input id="file" name="file" type="file" accept={kat === "keuangan" ? "application/pdf" : undefined} /></div>
            <div className="fld"><label className="f" htmlFor="url">atau link (Google Drive, YouTube, situs)</label><input id="url" name="url" inputMode="url" placeholder="https://…" /></div>
            <button className="btn p" disabled={sibuk || (privatPilih && !privatSiap)}>{sibuk ? <><span className="spin" />Menerbitkan…</> : kat === "keuangan" ? "Terbitkan laporan" : khusus ? "Terbitkan (khusus anggota)" : "Tambahkan"}</button>
          </form>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <section className="card"><h2>Laporan keuangan</h2><DaftarBacaan L={L.filter((b) => b.kategori === "keuangan")} onHapus={hapus} /></section>
            <section className="card"><h2>Bacaan</h2><DaftarBacaan L={L.filter((b) => b.kategori !== "keuangan")} onHapus={hapus} /></section>
          </div>
        </div>
      </main>
    </>
  );
}
