"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PBand } from "@/components/ShellPengurus";
import { Bars, Ikon, Sheet, toast } from "@/components/ui";
import { Kerangka } from "@/components/Loading";
import { ChatKeluhan } from "@/components/ChatKeluhan";
import { sb } from "@/lib/supabase/client";
import { ambilKaryawan, useOrg } from "@/lib/data";
import { cetak, laporanKeluhan, nomorKeluhan, rekapKeluhan } from "@/lib/cetak";
import { siapkanPdf, pdfDaftarKeluhan, unduhPdf } from "@/lib/pdf";
import { lokal, tglID, tglS, today, waLink } from "@/lib/fmt";
import { KAT, STS, type Aduan, type Karyawan, type Keluhan } from "@/lib/types";

type Form = Partial<Keluhan>;
const OPEN = (k: Keluhan) => k.status !== "Selesai";

function Isi() {
  const router = useRouter();
  const sp = useSearchParams();
  const { org } = useOrg();
  const [L, setL] = useState<Keluhan[] | null>(null);
  const [adu, setAdu] = useState<Aduan[]>([]);
  const [kar, setKar] = useState<Karyawan[]>([]);
  const [q, setQ] = useState("");
  const [fSt, setFSt] = useState("open");
  const [bln, setBln] = useState(today().slice(0, 7));
  const [dari, setDari] = useState(today().slice(0, 8) + "01");
  const [sampai, setSampai] = useState(today());
  const [f, setF] = useState<Form | null>(null);
  const [cari, setCari] = useState("");

  const muat = useCallback(async () => {
    const [a, b] = await Promise.all([
      sb().from("keluhan").select("*").order("tgl", { ascending: false }).limit(5000),
      sb().from("aduan").select("*").eq("ditangani", false).order("created_at", { ascending: false }),
    ]);
    setL((a.data as Keluhan[]) || []);
    setAdu((b.data as Aduan[]) || []);
  }, []);

  useEffect(() => {
    muat();
    ambilKaryawan().then(setKar).catch(() => {});
  }, [muat]);

  // buka dari tautan (?baru=1&no=..., ?buka=id)
  useEffect(() => {
    if (!L) return;
    if (sp.get("buka")) { const k = L.find((x) => x.id === sp.get("buka")); if (k) setF({ ...k }); }
    else if (sp.get("baru")) {
      const no = sp.get("no");
      router.replace(no ? "/p/catatan?baru=" + encodeURIComponent(no) : "/p/karyawan");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L === null, kar.length]);

  function pelapor(k?: Karyawan): Form {
    return k ? { no_staff: k.no_staff, nama: k.nama, dept: k.dept, posisi: k.posisi, serikat: k.serikat ? "ANGGOTA" : "NON ANGGOTA", telp: k.telp || k.hp } : {};
  }


  async function nomorBaru(tgl: string) {
    const y = tgl.slice(0, 4);
    const { count } = await sb().from("keluhan").select("id", { count: "exact", head: true }).gte("tgl", `${y}-01-01`).lte("tgl", `${y}-12-31`);
    return nomorKeluhan(org, tgl, (count || 0) + 1);
  }

  async function simpan() {
    if (!f) return;
    if (!f.nama) { toast("Pilih pelapor dulu."); return; }
    if (!f.judul?.trim()) { toast("Isi judul singkat keluhan."); return; }
    const d: Form = { ...f };
    if (!d.nomor) d.nomor = await nomorBaru(d.tgl || today());
    d.selesai = d.status === "Selesai" ? d.selesai || today() : null;
    const { id, created_at: _c, ...row } = d as Keluhan;
    const r = id ? await sb().from("keluhan").update(row).eq("id", id) : await sb().from("keluhan").insert(row);
    if (r.error) { toast("Gagal menyimpan: " + r.error.message); return; }
    toast("Keluhan " + d.nomor + " disimpan.");
    setF(null);
    muat();
  }

  async function hapus() {
    if (!f?.id || !confirm(`Hapus keluhan ${f.nomor} (${f.nama}) permanen?`)) return;
    const { error } = await sb().from("keluhan").delete().eq("id", f.id);
    if (error) { toast(error.message); return; }
    setF(null);
    muat();
  }

  async function jadikan(a: Aduan) {
    const d = a.data || {};
    const k = kar.find((x) => String(x.no_staff) === String(d.no || a.no_staff || "").trim());
    const tgl = lokal(a.created_at);
    const row: Form = {
      tgl, kat: KAT.includes(d.kat || "") ? d.kat : "Lainnya", status: "Baru", pic: org.ketua, judul: d.judul || "(tanpa judul)", kro: d.kro || "", tun: d.tun || "",
      ...(k ? pelapor(k) : { no_staff: d.no || null, nama: d.nama || "(tanpa nama)", dept: d.dept || "", serikat: "" }),
      telp: d.wa || k?.telp || null,
      user_id: a.user_id || null,
    };
    row.nomor = await nomorBaru(tgl);
    const { error } = await sb().from("keluhan").insert(row);
    if (error) { toast(error.message); return; }
    await sb().from("aduan").update({ ditangani: true }).eq("id", a.id);
    toast("Masuk daftar keluhan sebagai " + row.nomor);
    muat();
  }

  async function hapusAduan(a: Aduan) {
    if (!confirm(`Hapus aduan "${a.data.judul}" permanen?`)) return;
    await sb().from("aduan").delete().eq("id", a.id);
    muat();
  }

  const tampil = useMemo(() => {
    const s = q.toLowerCase();
    return (L || []).filter((k) => (!fSt || (fSt === "open" ? OPEN(k) : k.status === fSt)) && (!s || [k.nama, k.no_staff, k.judul, k.kat, k.dept, k.nomor].join(" ").toLowerCase().includes(s)));
  }, [L, q, fSt]);
  const R = useMemo(() => (L || []).filter((k) => k.tgl.slice(0, 7) === bln), [L, bln]);
  const rentang = useMemo(() => (L || []).filter((k) => k.tgl >= dari && k.tgl <= sampai), [L, dari, sampai]);
  const [fUnd, setFUnd] = useState("");
  const rentangF = useMemo(() => rentang.filter((k) => !fUnd || (fUnd === "open" ? OPEN(k) : k.status === fUnd)), [rentang, fUnd]);
  const [unduh, setUnduh] = useState(false);
  async function unduhRentang() {
    if (dari > sampai) { toast("Tanggal \"Dari\" harus sebelum \"Sampai\"."); return; }
    if (!rentangF.length) { toast("Tidak ada keluhan pada rentang & status itu."); return; }
    setUnduh(true);
    try {
      await siapkanPdf();
      const lbl = fUnd === "" ? "" : fUnd === "open" ? " (Belum selesai)" : ` (${fUnd})`;
      unduhPdf(pdfDaftarKeluhan(org, dari, sampai, rentangF), `Daftar keluhan ${dari} sd ${sampai}${lbl}.pdf`);
    } catch { toast("Gagal membuat PDF."); }
    setUnduh(false);
  }
  const cnt = (fn: (k: Keluhan) => string) => {
    const o: Record<string, number> = {};
    R.forEach((k) => { const v = fn(k) || "-"; o[v] = (o[v] || 0) + 1; });
    return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v, w: v, t: String(v) }));
  };
  const saran = cari.length >= 2 ? kar.filter((k) => (k.no_staff + " " + k.nama).toLowerCase().includes(cari.toLowerCase())).sort((a, b) => (a.status === "AKTIF" ? 0 : 1) - (b.status === "AKTIF" ? 0 : 1)).slice(0, 8) : [];
  const set = (k: keyof Keluhan, v: string) => setF((x) => (x ? { ...x, [k]: v } : x));

  return (
    <main className="page">
      <div className="btns"><button className="btn p" onClick={() => router.push("/p/karyawan")}><Ikon n="plus" s={18} />Catat Internal</button><span className="hint">Pilih karyawan untuk membuat catatan khusus pengurus.</span></div>

      {adu.length > 0 && (
        <section className="card" style={{ borderColor: "var(--red)" }}>
          <div className="row-h"><h2>Masuk dari formulir ({adu.length})</h2><button className="btn s" onClick={muat}>Muat ulang</button></div>
          {adu.map((a) => {
            const d = a.data || {};
            return (
              <div key={a.id} className="todo r" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                <div className="small"><b>{d.judul}</b> <span className="tag">{d.kat}</span><br /><span className="mut">{tglID(lokal(a.created_at))} · {d.nama || "Tanpa nama"}{d.no ? " · " + d.no : ""} · {d.dept || "-"}{d.wa ? " · WA " + d.wa : ""}</span></div>
                <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{d.kro}</p>
                {d.tun && <p className="hint" style={{ whiteSpace: "pre-wrap" }}>Harapan: {d.tun}</p>}
                <div className="btns">
                  <button className="btn p s" onClick={() => jadikan(a)}>Jadikan keluhan</button>
                  {waLink(d.wa) && <a className="btn s wa" href={waLink(d.wa)} target="_blank" rel="noopener">WA</a>}
                  <button className="btn s x" onClick={() => hapusAduan(a)}>Hapus</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <div className="cols">
        <section className="card">
          <h2>Daftar keluhan</h2>
          <div className="tools">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari…" aria-label="Cari keluhan" />
            <select value={fSt} onChange={(e) => setFSt(e.target.value)} aria-label="Saring status"><option value="">Semua status</option><option value="open">Belum selesai</option>{STS.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          {L === null && <Kerangka baris={4} />}
          <div className="rows">
            {tampil.map((k) => (
              <button key={k.id} className="rowc" onClick={() => setF({ ...k })}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: 14.5 }}>{k.judul}</b>
                  <span className="small mut" style={{ display: "block" }}>{k.nomor?.split("/")[0]} · {tglS(k.tgl)} · {k.nama} · {k.dept}</span>
                </span>
                <span className={"tag" + (k.status === "Selesai" ? " ok" : "")}>{k.status}</span>
              </button>
            ))}
            {L && !tampil.length && <p className="empty">{L.length ? "Tidak ada yang cocok." : "Belum ada keluhan tercatat."}</p>}
          </div>
        </section>

        <section className="card">
          <div className="tools"><h2 style={{ flex: "1 1 auto" }}>Rekap bulanan</h2><input type="month" value={bln} onChange={(e) => setBln(e.target.value)} aria-label="Bulan rekap" style={{ flex: "0 1 170px" }} /></div>
          <div className="grid3">
            <div className="stat"><b>{R.length}</b><span>masuk</span></div>
            <div className="stat"><b>{R.filter((k) => !OPEN(k)).length}</b><span>selesai</span></div>
            <div className="stat soft"><b>{R.filter(OPEN).length}</b><span>belum selesai</span></div>
          </div>
          <h3>Per kategori</h3><Bars items={cnt((k) => k.kat)} />
          <h3>Departemen terbanyak</h3><Bars items={cnt((k) => k.dept || "").slice(0, 8)} />
          <button className="btn" onClick={() => cetak(rekapKeluhan(org, bln, R, STS))}><Ikon n="print" s={18} />Cetak rekap bulanan</button>
        </section>
      </div>

      <section className="card">
        <h2>Unduh daftar keluhan (PDF)</h2>
        <p className="hint">Pilih rentang tanggal &amp; status, lalu unduh berkas PDF <b>ringkas 2 kolom</b> (hemat kertas) yang siap dicetak atau dibagikan. Khusus pengurus.</p>
        <div className="tools">
          <div className="fld" style={{ flex: "1 1 140px" }}><label className="f" htmlFor="dari">Dari tanggal</label><input id="dari" type="date" value={dari} max={sampai} onChange={(e) => setDari(e.target.value)} /></div>
          <div className="fld" style={{ flex: "1 1 140px" }}><label className="f" htmlFor="sampai">Sampai tanggal</label><input id="sampai" type="date" value={sampai} min={dari} onChange={(e) => setSampai(e.target.value)} /></div>
          <div className="fld" style={{ flex: "1 1 160px" }}><label className="f" htmlFor="fund">Status</label><select id="fund" value={fUnd} onChange={(e) => setFUnd(e.target.value)}><option value="">Semua status</option><option value="open">Belum selesai</option>{STS.map((s) => <option key={s}>{s}</option>)}</select></div>
        </div>
        <div className="btns"><button className="btn p" onClick={unduhRentang} disabled={unduh || !rentangF.length}>{unduh ? <span className="spin" /> : <><Ikon n="down" s={18} />Unduh PDF ({rentangF.length} keluhan)</>}</button></div>
      </section>

      <Sheet open={!!f} onClose={() => setF(null)} title={f?.id ? "Keluhan " + (f.nomor || "") : "Keluhan baru"}>
        {f && (
          <div className="form">
            <div className="fld">
              {f.id ? (
                <>
                  <label className="f">Pelapor</label>
                  <div className="todo"><span className="small"><b>{f.nama}</b> · {f.no_staff || "-"}<br />{f.dept}{f.posisi ? " · " + f.posisi : ""}{f.serikat ? " · " + f.serikat : ""}</span></div>
                </>
              ) : (
                <>
                  <label className="f" htmlFor="pel">Pelapor (cari nama / no. staff)</label>
                  <input id="pel" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Ketik minimal 2 huruf…" />
                  {saran.length > 0 && (
                    <div className="rows" style={{ marginTop: 6 }}>
                      {saran.map((k) => (
                        <button key={k.no_staff} type="button" className="rowc" onClick={() => { setF({ ...f, ...pelapor(k) }); setCari(""); }}>
                          <span><b>{k.nama}</b> · {k.no_staff}<br /><span className="small mut">{k.dept} · {k.status}</span></span>
                        </button>
                      ))}
                    </div>
                  )}
                  {f.nama && <div className="todo" style={{ marginTop: 6 }}><span className="small"><b>{f.nama}</b> · {f.no_staff || "-"}<br />{f.dept} · {f.posisi} · {f.serikat}</span></div>}
                </>
              )}
            </div>
            {f.id && <p className="hint">Isi laporan dari pelapor terkunci. Yang bisa diubah: Status, PIC, catatan internal, dan balasan pada percakapan.</p>}
            <div className="two">
              <div className="fld"><label className="f" htmlFor="tgl">Tanggal lapor</label><input id="tgl" type="date" value={f.tgl || ""} onChange={(e) => set("tgl", e.target.value)} disabled={!!f.id} /></div>
              <div className="fld"><label className="f" htmlFor="kat">Kategori</label><select id="kat" value={f.kat} onChange={(e) => set("kat", e.target.value)} disabled={!!f.id}>{KAT.map((k) => <option key={k}>{k}</option>)}</select></div>
              <div className="fld"><label className="f" htmlFor="st">Status</label><select id="st" value={f.status} onChange={(e) => set("status", e.target.value)}>{STS.map((k) => <option key={k}>{k}</option>)}</select></div>
              <div className="fld"><label className="f" htmlFor="pic">Ditangani oleh (PIC)</label><input id="pic" value={f.pic || ""} onChange={(e) => set("pic", e.target.value)} /></div>
            </div>
            <div className="fld"><label className="f" htmlFor="jud">Judul singkat</label><input id="jud" value={f.judul || ""} onChange={(e) => set("judul", e.target.value)} placeholder="cth. Lembur hari Minggu tidak dibayar" disabled={!!f.id} /></div>
            <div className="fld"><label className="f" htmlFor="kro">Kronologi</label><textarea id="kro" value={f.kro || ""} onChange={(e) => set("kro", e.target.value)} disabled={!!f.id} /></div>
            <div className="fld"><label className="f" htmlFor="tun">Tuntutan / harapan pelapor</label><textarea id="tun" value={f.tun || ""} onChange={(e) => set("tun", e.target.value)} style={{ minHeight: 80 }} disabled={!!f.id} /></div>
            <div className="fld"><label className="f" htmlFor="tl">Tindak lanjut &amp; hasil (catatan internal)</label><textarea id="tl" value={f.tl || ""} onChange={(e) => set("tl", e.target.value)} style={{ minHeight: 80 }} /></div>
            {f.id && <div className="fld"><label className="f">Percakapan dengan pelapor</label><ChatKeluhan keluhanId={f.id} peran="pengurus" /></div>}
            <div className="btns">
              <button className="btn p" onClick={simpan}>Simpan</button>
              <button className="btn" onClick={async () => cetak(laporanKeluhan(org, { ...f, nomor: f.nomor || (await nomorBaru(f.tgl || today())) + " (belum disimpan)" }))}><Ikon n="print" s={18} />Cetak laporan</button>
              {waLink(f.telp) && <a className="btn wa" href={waLink(f.telp)} target="_blank" rel="noopener">WA pelapor</a>}
              {f.id && <button className="btn x" onClick={hapus}>Hapus</button>}
            </div>
          </div>
        )}
      </Sheet>
    </main>
  );
}

export default function HalKeluhan() {
  return (
    <>
      <PBand judul="Keluhan anggota" sub="Catat, tindak lanjuti, cetak laporan" />
      <Suspense><Isi /></Suspense>
    </>
  );
}
