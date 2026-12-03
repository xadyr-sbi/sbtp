"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { ambilKaryawan } from "@/lib/data";
import { lokal, num, tglID, waLink, waNum } from "@/lib/fmt";
import type { Karyawan } from "@/lib/types";

type Penerima = { no: string; nama: string; wa: string };
type Bc = { id: string; pesan: string; sasaran: string; penerima: Penerima[]; terkirim: string[]; created_at: string };

const isi = (pesan: string, p: Penerima) => pesan.replace(/\{nama\}/gi, p.nama.split(" ")[0]);

export default function HalBroadcast() {
  const [kar, setKar] = useState<Karyawan[]>([]);
  const [riwayat, setRiwayat] = useState<Bc[]>([]);
  const [pesan, setPesan] = useState("Assalamualaikum {nama},\n\n");
  const [sas, setSas] = useState("anggota");
  const [dep, setDep] = useState("");
  const [aktif, setAktif] = useState<Bc | null>(null);

  const muat = useCallback(async () => {
    const { data } = await sb().from("broadcast").select("*").order("created_at", { ascending: false }).limit(20);
    setRiwayat((data as Bc[]) || []);
  }, []);
  useEffect(() => { ambilKaryawan().then(setKar).catch(() => {}); muat(); }, [muat]);

  const depts = useMemo(() => [...new Set(kar.filter((k) => k.status === "AKTIF").map((k) => k.dept).filter(Boolean))].sort() as string[], [kar]);
  const target = useMemo(() => kar.filter((k) => k.status === "AKTIF" && (sas === "non" ? !k.serikat : k.serikat) && (!dep || k.dept === dep) && waNum(k.telp)), [kar, sas, dep]);

  async function buat() {
    if (pesan.trim().length < 5) { toast("Tulis pesannya dulu."); return; }
    if (!target.length) { toast("Tidak ada penerima dengan nomor WA."); return; }
    const penerima = target.map((k) => ({ no: k.no_staff, nama: k.nama, wa: waNum(k.telp) }));
    const sasaran = (sas === "non" ? "Non anggota aktif" : "Anggota aktif") + (dep ? " · " + dep : "");
    const { data, error } = await sb().from("broadcast").insert({ pesan, sasaran, penerima }).select().single();
    if (error) { toast(error.message); return; }
    setAktif(data as Bc);
    muat();
  }

  const sisa = aktif ? aktif.penerima.filter((p) => !aktif.terkirim.includes(p.no)) : [];
  const next = sisa[0];

  async function tandai(p: Penerima) {
    if (!aktif) return;
    const terkirim = [...aktif.terkirim, p.no];
    setAktif({ ...aktif, terkirim });
    await sb().from("broadcast").update({ terkirim }).eq("id", aktif.id);
  }
  function kirim() {
    if (!next) return;
    window.open(waLink(next.wa, isi(aktif!.pesan, next)), "_blank", "noopener");
    tandai(next);
  }

  return (
    <>
      <PBand judul="Broadcast WA" sub="Dikirim satu per satu dari WA Bapak" />
      <main className="page">
        {aktif ? (
          <section className="card">
            <div className="row-h"><h2>Sedang mengirim</h2><button className="btn s" onClick={() => { setAktif(null); muat(); }}>Tutup</button></div>
            <p className="small mut" style={{ margin: 0 }}>{aktif.sasaran} · {num(aktif.terkirim.length)} dari {num(aktif.penerima.length)} terkirim</p>
            <div className="prog"><i style={{ width: `${(aktif.terkirim.length / Math.max(1, aktif.penerima.length)) * 100}%`, background: "var(--wa)" }} /></div>
            {next ? (
              <>
                <div className="todo"><span className="small"><b>Berikutnya: {next.nama}</b> · {next.no}<br /><span className="mut">+{next.wa}</span></span></div>
                <div className="paper" style={{ fontFamily: "Archivo, sans-serif", fontSize: 14, whiteSpace: "pre-wrap", padding: 14 }}>{isi(aktif.pesan, next)}</div>
                <button className="btn wa full" style={{ minHeight: 56, fontSize: 16 }} onClick={kirim}><Ikon n="wa" />Kirim ke {next.nama.split(" ")[0]}</button>
                <button className="btn s" onClick={() => tandai(next)}>Lewati</button>
                <p className="hint">Setiap ketukan membuka WhatsApp dengan pesan siap kirim. Tekan kirim di WhatsApp, lalu kembali ke sini untuk penerima berikutnya. Beri jeda agar nomor tidak diblokir WhatsApp.</p>
              </>
            ) : <div className="okmsg">Semua penerima sudah diproses.</div>}
          </section>
        ) : (
          <section className="card form">
            <h2>Pesan baru</h2>
            <div className="fld"><label className="f" htmlFor="pesan">Pesan (tulis {"{nama}"} untuk nama penerima)</label><textarea id="pesan" value={pesan} onChange={(e) => setPesan(e.target.value)} style={{ minHeight: 150 }} /></div>
            <div className="chips">
              <button type="button" className={"chip" + (sas === "anggota" ? " on" : "")} onClick={() => setSas("anggota")}>Anggota aktif</button>
              <button type="button" className={"chip" + (sas === "non" ? " on" : "")} onClick={() => setSas("non")}>Non anggota (rekrutmen)</button>
            </div>
            <select value={dep} onChange={(e) => setDep(e.target.value)} aria-label="Departemen"><option value="">Semua departemen</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
            <div className="todo"><span className="small"><b>{num(target.length)} penerima</b> dengan nomor WA</span></div>
            <button className="btn wa" onClick={buat}><Ikon n="wa" s={18} />Mulai kirim</button>
            <p className="hint">Untuk sementara pesan dikirim lewat WhatsApp di HP Bapak, satu per satu. Kemajuan tersimpan, jadi bisa dilanjutkan kapan saja atau dari HP pengurus lain.</p>
          </section>
        )}

        <section className="card">
          <h2>Riwayat</h2>
          <div className="rows">
            {riwayat.map((b) => (
              <div key={b.id} className="rowc" style={{ cursor: "default" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.pesan.replace(/\s+/g, " ")}</b>
                  <span className="small mut">{tglID(lokal(b.created_at))} · {b.sasaran} · {num(b.terkirim.length)}/{num(b.penerima.length)}</span>
                </span>
                {b.terkirim.length < b.penerima.length && <button className="btn s" onClick={() => setAktif(b)}>Lanjutkan</button>}
              </div>
            ))}
            {!riwayat.length && <p className="hint">Belum ada broadcast.</p>}
          </div>
        </section>
      </main>
    </>
  );
}
