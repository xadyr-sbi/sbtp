"use client";

import { useCallback, useEffect, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { useOrg } from "@/lib/data";
import { TPL, cetak, nomorSurat, suratHTML } from "@/lib/cetak";
import { tglID, tglS, today, unduh } from "@/lib/fmt";
import type { Surat } from "@/lib/types";

export default function HalSurat() {
  const { org } = useOrg();
  const [arsip, setArsip] = useState<Surat[]>([]);
  const [s, setS] = useState<Surat | null>(null);
  const [lihat, setLihat] = useState(false);

  const muat = useCallback(async () => {
    const { data } = await sb().from("surat").select("*").order("created_at", { ascending: false });
    setArsip((data as Surat[]) || []);
    return (data as Surat[]) || [];
  }, []);

  const isiTpl = useCallback((jenis: string, ars: Surat[], tgl = today()) => {
    const t = TPL[jenis];
    setS({
      jenis, tgl, no: nomorSurat(org, tgl, ars), hal: t.hal, lamp: t.lamp, kpd: t.kpd(org), isi: t.isi(org),
      tem: ["bipartit", "perusahaan", "keluhan"].includes(jenis) ? "Kepala Dinas Ketenagakerjaan Kabupaten ....................\nPengurus Pusat FSBI\nArsip" : "Arsip",
    });
  }, [org]);

  useEffect(() => { muat().then((a) => isiTpl("undangan", a)); }, [muat, isiTpl]);

  const set = (k: keyof Surat, v: string) => setS((x) => (x ? { ...x, [k]: v } : x));

  async function simpan() {
    if (!s) return;
    const { id: _i, created_at: _c, ...row } = s;
    const { error } = await sb().from("surat").insert({ ...row, tgl: row.tgl || null });
    if (error) { toast(error.message); return; }
    toast("Surat disimpan ke arsip.");
    const a = await muat();
    setS({ ...s, no: nomorSurat(org, s.tgl, a) });
  }
  async function hapus(x: Surat) {
    if (!confirm("Hapus surat ini dari arsip?")) return;
    await sb().from("surat").delete().eq("id", x.id!);
    muat();
  }
  async function salin() {
    if (!s) return;
    try {
      await navigator.clipboard.writeText(`Nomor    : ${s.no}\nLampiran : ${s.lamp}\nPerihal  : ${s.hal}\n\n${org.kota}, ${tglID(s.tgl)}\n\nKepada Yth.\n${s.kpd}\n\n${s.isi}\n\nKetua,\n\n\n${org.ketua}\n\nSekretaris,\n\n\n${org.sekr}`);
      toast("Teks surat disalin.");
    } catch { toast("Browser menolak menyalin."); }
  }
  function unduhHtml() {
    if (!s) return;
    const css = [...document.styleSheets].flatMap((ss) => { try { return [...ss.cssRules].map((r) => r.cssText); } catch { return []; } }).filter((t) => /\.(paper|kop|pen|ttd)/.test(t)).join("\n");
    unduh("Surat-" + (s.no || "").replace(/[^\w-]+/g, "-") + ".html", `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${s.hal || "Surat"}</title><base href="${location.origin}/"><style>@page{size:A4;margin:20mm 20mm 20mm 30mm}body{margin:0}${css}.paper{box-shadow:none;padding:0;font-size:12pt}</style></head><body><div class="paper">${suratHTML(org, s)}</div></body></html>`, "text/html");
  }

  return (
    <>
      <PBand judul="Pembuat surat" sub="Kop resmi SBTP-FSBI" />
      <main className="page">
        {s && (
          <div className="cols">
            <section className="card form">
              <div className="fld"><label className="f" htmlFor="jenis">Jenis surat</label>
                <select id="jenis" value={s.jenis} onChange={(e) => isiTpl(e.target.value, arsip, s.tgl)}>{Object.entries(TPL).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}</select></div>
              <div className="two">
                <div className="fld"><label className="f" htmlFor="no">Nomor surat</label><input id="no" value={s.no} onChange={(e) => set("no", e.target.value)} /></div>
                <div className="fld"><label className="f" htmlFor="tgl">Tanggal</label><input id="tgl" type="date" value={s.tgl} onChange={(e) => set("tgl", e.target.value)} /></div>
                <div className="fld"><label className="f" htmlFor="lamp">Lampiran</label><input id="lamp" value={s.lamp} onChange={(e) => set("lamp", e.target.value)} /></div>
                <div className="fld"><label className="f" htmlFor="hal">Perihal</label><input id="hal" value={s.hal} onChange={(e) => set("hal", e.target.value)} /></div>
              </div>
              <div className="fld"><label className="f" htmlFor="kpd">Kepada Yth.</label><textarea id="kpd" value={s.kpd} onChange={(e) => set("kpd", e.target.value)} style={{ minHeight: 84 }} /></div>
              <div className="fld"><label className="f" htmlFor="isi">Isi surat</label><textarea id="isi" value={s.isi} onChange={(e) => set("isi", e.target.value)} style={{ minHeight: 260 }} /></div>
              <div className="fld"><label className="f" htmlFor="tem">Tembusan (satu per baris)</label><textarea id="tem" value={s.tem} onChange={(e) => set("tem", e.target.value)} style={{ minHeight: 70 }} /></div>
              <div className="btns">
                <button className="btn p" onClick={() => cetak(`<div class="paper">${suratHTML(org, s)}</div>`)}><Ikon n="print" s={18} />Cetak / PDF</button>
                <button className="btn" onClick={() => setLihat(!lihat)}>{lihat ? "Tutup pratinjau" : "Pratinjau"}</button>
                <button className="btn" onClick={simpan}>Simpan ke arsip</button>
                <button className="btn" onClick={salin}>Salin teks</button>
                <button className="btn" onClick={unduhHtml}>Unduh .html</button>
              </div>
            </section>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lihat && <div className="paper" dangerouslySetInnerHTML={{ __html: suratHTML(org, s) }} />}
              <section className="card">
                <h2>Arsip surat</h2>
                <div className="rows">
                  {arsip.map((x) => (
                    <div key={x.id} className="rowc" style={{ cursor: "default" }}>
                      <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14 }}>{x.hal || "(tanpa perihal)"}</b><span className="small mut">{x.no} · {tglS(x.tgl)}</span></span>
                      <button className="btn s" onClick={() => { setS({ ...x, jenis: x.jenis || "bebas", tgl: x.tgl || today() }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Buka</button>
                      <button className="btn s x" onClick={() => hapus(x)} aria-label="Hapus">✕</button>
                    </div>
                  ))}
                  {!arsip.length && <p className="hint">Belum ada surat diarsipkan.</p>}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
