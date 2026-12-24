"use client";

import { KolomCari } from "@/components/KolomCari";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import { Ikon, toast } from "@/components/ui";
import { Kerangka } from "@/components/Loading";
import { sb } from "@/lib/supabase/client";
import { ambilFotoMap, ambilKaryawan, semua, useOrg } from "@/lib/data";
import { cetak, daftarKode, lembarKta } from "@/lib/cetak";
import { acak, num, tglID, tglS, today, waLink } from "@/lib/fmt";
import { noAnggota, type Karyawan } from "@/lib/types";

const PER = 50;

export default function HalKta() {
  const { org } = useOrg();
  const [kar, setKar] = useState<Karyawan[] | null>(null);
  const [adaFoto, setAdaFoto] = useState<Set<string>>(new Set());
  const [dicetak, setDicetak] = useState<Record<string, string>>({});
  const [kode, setKode] = useState<Record<string, { kode: string; dipakai: string | null }>>({});
  const [akun, setAkun] = useState<Set<string>>(new Set());
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("");
  const [fAkun, setFAkun] = useState("");
  const [pg, setPg] = useState(0);
  const [prev, setPrev] = useState<{ k: Karyawan; foto: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    const [k, f, c, a, p] = await Promise.all([
      ambilKaryawan(),
      semua<{ no_staff: string }>("foto", "no_staff"),
      semua<{ no_staff: string; tgl: string }>("kta_cetak"),
      semua<{ no_staff: string; kode: string; dipakai: string | null }>("aktivasi"),
      semua<{ no_staff: string; peran: string }>("pengguna", "no_staff,peran"),
    ]);
    setKar(k);
    setAdaFoto(new Set(f.map((x) => x.no_staff)));
    setDicetak(Object.fromEntries(c.map((x) => [x.no_staff, x.tgl])));
    setKode(Object.fromEntries(a.map((x) => [x.no_staff, { kode: x.kode, dipakai: x.dipakai }])));
    setAkun(new Set(p.filter((x) => x.peran === "anggota").map((x) => x.no_staff)));
  }, []);
  useEffect(() => { muat().catch((e) => toast(e.message)); }, [muat]);

  const ang = useMemo(() => (kar || []).filter((k) => k.serikat && k.status === "AKTIF"), [kar]);
  const depts = useMemo(() => [...new Set(ang.map((k) => k.dept).filter(Boolean))].sort() as string[], [ang]);
  const F = useMemo(() => {
    const s = q.toLowerCase();
    return ang.filter((k) => (!dep || k.dept === dep) && (!s || (k.no_staff + " " + k.nama).toLowerCase().includes(s)) &&
      (!fAkun || (fAkun === "aktif" ? akun.has(k.no_staff) : fAkun === "kode" ? !akun.has(k.no_staff) && kode[k.no_staff] && !kode[k.no_staff].dipakai : !akun.has(k.no_staff) && !kode[k.no_staff])));
  }, [ang, q, dep, fAkun, akun, kode]);
  const pages = Math.max(1, Math.ceil(F.length / PER));
  const page = Math.min(pg, pages - 1);
  const terpilih = ang.filter((k) => pick.has(k.no_staff));

  useEffect(() => {
    const k = terpilih[0] || F[0];
    if (!k) { setPrev(null); return; }
    ambilFotoMap([k.no_staff]).then((m) => setPrev({ k, foto: m[k.no_staff] || "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terpilih[0]?.no_staff, F[0]?.no_staff]);

  const toggle = (no: string) => setPick((s) => { const n = new Set(s); if (n.has(no)) n.delete(no); else n.add(no); return n; });

  async function cetakKta() {
    if (!terpilih.length) { toast("Pilih minimal satu anggota."); return; }
    setSibuk(true);
    const foto = await ambilFotoMap(terpilih.map((k) => k.no_staff));
    setSibuk(false);
    cetak(lembarKta(org, terpilih, foto), true);
  }
  async function tandai() {
    if (!terpilih.length) { toast("Pilih anggota dulu."); return; }
    const { error } = await sb().from("kta_cetak").upsert(terpilih.map((k) => ({ no_staff: k.no_staff, tgl: today() })), { onConflict: "no_staff" });
    if (error) { toast(error.message); return; }
    toast("Ditandai sudah dicetak.");
    setPick(new Set());
    muat();
  }
  async function buatKode() {
    if (!terpilih.length) { toast("Pilih anggota dulu."); return; }
    const sudah = terpilih.filter((k) => akun.has(k.no_staff)).length;
    if (!confirm(`Buat kode aktivasi baru untuk ${terpilih.length} anggota?${sudah ? ` ${sudah} di antaranya sudah punya akun: kode baru dipakai untuk mengganti kata sandi.` : ""} Kode lama tidak berlaku lagi.`)) return;
    const rows = terpilih.map((k) => ({ no_staff: k.no_staff, kode: acak(6), dibuat: new Date().toISOString(), dipakai: null }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb().from("aktivasi").upsert(rows.slice(i, i + 500), { onConflict: "no_staff" });
      if (error) { toast(error.message); return; }
    }
    toast(`${rows.length} kode dibuat. Cetak daftarnya atau kirim lewat WA.`);
    await muat();
  }
  function cetakKode() {
    const L = terpilih.filter((k) => kode[k.no_staff] && !kode[k.no_staff].dipakai).map((k) => ({ no: k.no_staff, nama: k.nama, dept: k.dept || "", kode: kode[k.no_staff].kode }));
    if (!L.length) { toast("Anggota terpilih belum punya kode yang belum terpakai."); return; }
    cetak(daftarKode(org, L));
  }
  const pesanKode = (k: Karyawan) => `Halo ${k.nama}, berikut kode aktivasi akun anggota SBTP-FSBI.\nNo. Staff: ${k.no_staff}\nKode: ${kode[k.no_staff]?.kode}\nAktivasi di: ${typeof window !== "undefined" ? window.location.origin : ""}/aktivasi\nJangan berikan kode ini kepada orang lain.`;

  return (
    <>
      <PBand judul="KTA & aktivasi akun" sub={`${num(ang.length)} anggota aktif`} />
      <main className="page">
        <div className="cols">
          <section className="card">
            <div className="tools">
              <KolomCari label="Cari anggota" className="sisip"><input enterKeyHint="search" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} placeholder="Cari anggota…" aria-label="Cari anggota" /></KolomCari>
              <select value={dep} onChange={(e) => { setDep(e.target.value); setPg(0); }} aria-label="Departemen"><option value="">Semua departemen</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
              <select value={fAkun} onChange={(e) => { setFAkun(e.target.value); setPg(0); }} aria-label="Status akun"><option value="">Semua status akun</option><option value="aktif">Akun aktif</option><option value="kode">Sudah ada kode</option><option value="belum">Belum ada kode</option></select>
            </div>
            <div className="tools">
              <button className="btn s" onClick={() => setPick(new Set([...pick, ...F.map((k) => k.no_staff)]))}>Pilih semua hasil ({num(F.length)})</button>
              <button className="btn s" onClick={() => setPick(new Set())}>Kosongkan</button>
              <span className="hint">{pick.size ? `${num(pick.size)} dipilih · ${Math.ceil(pick.size / 10)} lembar A4` : ""}</span>
            </div>
            <div className="rows">
              {kar === null && <Kerangka baris={6} />}
              {F.slice(page * PER, page * PER + PER).map((k) => {
                const kd = kode[k.no_staff];
                return (
                  <label key={k.no_staff} className="rowc" style={{ cursor: "pointer" }}>
                    <input type="checkbox" className="chk" checked={pick.has(k.no_staff)} onChange={() => toggle(k.no_staff)} aria-label={`Pilih ${k.nama}`} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ display: "block", fontSize: 14.5 }}>{k.nama}</b>
                      <span className="small mut">{k.no_staff} · {k.dept}</span>
                      <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                        <span className={"tag " + (adaFoto.has(k.no_staff) ? "ok" : "g")}>{adaFoto.has(k.no_staff) ? "Foto ada" : "Tanpa foto"}</span>
                        <span className={"tag " + (dicetak[k.no_staff] ? "ok" : "g")}>{dicetak[k.no_staff] ? "KTA " + tglS(dicetak[k.no_staff]) : "KTA belum"}</span>
                        <span className={"tag " + (akun.has(k.no_staff) ? "ok" : kd && !kd.dipakai ? "y" : "g")}>{akun.has(k.no_staff) ? (kd && !kd.dipakai ? "Akun · kode reset" : "Akun aktif") : kd && !kd.dipakai ? "Kode " + kd.kode : "Belum ada kode"}</span>
                      </span>
                    </span>
                    {kd && !kd.dipakai && waLink(k.telp) && (
                      <a className="btn s wa" href={waLink(k.telp, pesanKode(k))} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} aria-label={`Kirim kode ke ${k.nama} lewat WA`}><Ikon n="wa" s={16} /></a>
                    )}
                  </label>
                );
              })}
              {kar && !F.length && <p className="empty">{kar.length ? "Tidak ada anggota aktif yang cocok." : "Unggah data karyawan dulu."}</p>}
            </div>
            {pages > 1 && <div className="pager"><button className="btn s" disabled={page <= 0} onClick={() => setPg(page - 1)}>‹</button><span>{page + 1}/{pages}</span><button className="btn s" disabled={page >= pages - 1} onClick={() => setPg(page + 1)}>›</button></div>}
          </section>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <section className="card">
              <h2>Kartu tanda anggota</h2>
              {prev && (
                <div className="kta">
                  <div className="hd"><span className="lg"><img src="/logo.png" alt="" /></span><div><span>SERIKAT BURUH TINGKAT PERUSAHAAN</span><span className="b">FEDERASI SERIKAT BURUH INDEPENDEN</span><span>(SBTP – FSBI) {org.pt.toUpperCase()}</span></div></div>
                  <div className="tl">KARTU TANDA ANGGOTA</div>
                  <img className="wm" src="/logo.png" alt="" aria-hidden="true" />
                  <div className="bd">
                    {prev.foto ? <img className="ph" src={prev.foto} alt="" /> : <div className="ph" />}
                    <dl><dt>No. Anggota</dt><dd>{noAnggota(prev.k.no_staff)}</dd><dt>Nama</dt><dd>{prev.k.nama}</dd><dt>Departemen</dt><dd>{prev.k.dept}</dd><dt>Perusahaan</dt><dd>{org.pt}</dd><dt>Masuk kerja</dt><dd>{tglID(prev.k.masuk)}</dd></dl>
                  </div>
                  <div className="st" />
                </div>
              )}
              <div className="btns">
                <button className="btn p" onClick={cetakKta} disabled={sibuk}><Ikon n="print" s={18} />{sibuk ? <><span className="spin" />Menyiapkan…</> : "Cetak KTA terpilih"}</button>
                <button className="btn" onClick={tandai}>Tandai sudah dicetak</button>
              </div>
              <p className="hint">10 kartu per A4, halaman belakang tersusun cermin untuk cetak bolak-balik. Saat mencetak pilih skala 100% dan margin &quot;Tidak ada&quot;. Foto diunggah dari detail karyawan.</p>
            </section>

            <section className="card">
              <h2>Aktivasi akun anggota</h2>
              <p className="lead">Anggota mengaktifkan akun sendiri di halaman Aktivasi dengan No. Staff + NIK KTP. Kode dari pengurus dipakai untuk anggota yang lupa kata sandi, atau yang NIK-nya di data Excel salah/kosong.</p>
              <div className="grid3">
                <div className="stat"><b>{num(ang.filter((k) => akun.has(k.no_staff)).length)}</b><span>akun aktif</span></div>
                <div className="stat"><b>{num(ang.filter((k) => !akun.has(k.no_staff) && kode[k.no_staff] && !kode[k.no_staff].dipakai).length)}</b><span>kode belum dipakai</span></div>
                <div className="stat"><b>{num(ang.filter((k) => !akun.has(k.no_staff) && !kode[k.no_staff]).length)}</b><span>belum ada kode</span></div>
              </div>
              <div className="btns">
                <button className="btn k" onClick={buatKode}><Ikon n="key" s={18} />Buat kode untuk terpilih</button>
                <button className="btn" onClick={cetakKode}><Ikon n="print" s={18} />Cetak daftar kode</button>
              </div>
              <p className="hint">Tombol hijau di samping nama mengirim kode lewat WA Bapak sendiri, satu per satu.</p>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
