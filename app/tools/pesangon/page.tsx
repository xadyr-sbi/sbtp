"use client";

import { useEffect, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon, toast } from "@/components/ui";
import { InputRp, Seg, BalikAlat, simpanLokal, bacaLokal } from "@/components/Alat";
import { sb } from "@/lib/supabase/client";
import { useOrg } from "@/lib/data";
import { rp, tglID } from "@/lib/fmt";
import { kirimPdf, pdfPesangon, siapkanPdf, unduhPdf } from "@/lib/pdf";
import { catatKunjungan } from "@/lib/lacak";
import {
  ALASAN, NAMA_REZIM, TGL_UU27, UPAH_ACUAN, hitungPesangon, isoD, kompensasiPkwt, rezimDari, teksMasa, type Pola,
} from "@/lib/alat";

const KUNCI = "sbtp-pesangon-v1";
type F = { mode: "tetap" | "pkwt"; masuk: string; phk: string; pokok: number; tmk: number; alasan: string; pola: Pola; cuti: number; ongkos: number; lain: number; pisah: number };
const AWAL: F = { mode: "tetap", masuk: "", phk: "", pokok: 0, tmk: 0, alasan: "tutup", pola: 5, cuti: 0, ongkos: 0, lain: 0, pisah: 0 };

export default function HitungPesangon() {
  const [f, setF] = useState<F>(AWAL);
  const [siap, setSiap] = useState(false);
  const [diri, setDiri] = useState<{ nama: string; masuk: string | null } | null>(null);
  const { org } = useOrg();
  const set = (p: Partial<F>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    const x = bacaLokal<F & { upah?: number }>(KUNCI);
    const y = { ...AWAL, phk: isoD(new Date()), ...(x || {}) } as F & { upah?: number };
    if (x && x.pokok === undefined && typeof x.upah === "number") y.pokok = x.upah;
    delete y.upah;
    setF(y);
    void siapkanPdf();
    setSiap(true);
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) return;
      const { data: p } = await sb().from("pengguna").select("peran,no_staff").eq("user_id", user.id).maybeSingle();
      if (p?.peran !== "anggota" || !p.no_staff) return;
      const { data } = await sb().from("karyawan").select("nama,masuk").eq("no_staff", p.no_staff).maybeSingle();
      if (data) setDiri(data as { nama: string; masuk: string | null });
    })();
  }, []);
  useEffect(() => { catatKunjungan("pesangon"); }, []);
  useEffect(() => { if (siap) simpanLokal(KUNCI, f); }, [f, siap]);

  const upah = (f.pokok || 0) + (f.tmk || 0);
  const rezim = f.phk ? rezimDari(f.phk) : "uu27";
  const L = ALASAN[rezim];
  const H = f.masuk && f.phk ? hitungPesangon({ ...f, upah, pisah: f.pisah || null }) : null;
  const a = H?.alasan || L.find((x) => x.id === f.alasan) || L[0];
  const K = f.mode === "pkwt" && f.masuk && f.phk ? kompensasiPkwt(f.masuk, f.phk, upah) : null;
  const salahTgl = !!f.masuk && !!f.phk && f.phk < f.masuk;
  const grup = [...new Set(L.map((x) => x.g))];
  const lengkap = !!f.masuk && !!f.phk && !salahTgl;

  const bulanUpah = (r: string) => (/× pengali/.test(r) && upah ? ` × ${rp(upah)}` : "");

  const namaPdf = `Perkiraan-${f.mode === "pkwt" ? "kompensasi-PKWT" : "pesangon"}-${f.phk || "tanggal"}.pdf`;
  function buatPdf() {
    const pkwt = f.mode === "pkwt";
    const mk = pkwt ? K?.mk : H?.mk;
    const baris = pkwt && K
      ? [{ k: "Uang kompensasi PKWT", rumus: K.bulan >= 1 ? `${String(K.bulan).replace(".", ",")} bulan ÷ 12 × ${rp(upah)}` : "masa kerja kurang dari 1 bulan", dasar: "PP 35/2021 Pasal 15–16", rp: K.rp }]
      : (H?.baris || []).map((b) => ({ k: b.k, rumus: b.rumus + bulanUpah(b.rumus), dasar: b.dasar, rp: b.rp }));
    return pdfPesangon({
      org, pkwt, masuk: tglID(f.masuk), phk: tglID(f.phk), masa: mk ? teksMasa(mk) : "-", pokok: f.pokok, tmk: f.tmk,
      alasan: pkwt ? undefined : `${a.l} (${a.pasal})`, aturan: pkwt ? undefined : NAMA_REZIM[rezim],
      baris, total: pkwt ? K?.rp || 0 : H?.total || 0,
    });
  }
  function kirim() {
    try {
      const total = f.mode === "pkwt" ? K?.rp || 0 : H?.total || 0;
      const cara = kirimPdf(buatPdf(), namaPdf, `Perkiraan ${f.mode === "pkwt" ? "kompensasi PKWT" : "pesangon PHK"}: ${rp(total)}`);
      if (cara === "unduh") toast("PDF terunduh. Lampirkan file itu di WhatsApp.");
    } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }
  function unduhHasil() {
    try { unduhPdf(buatPdf(), namaPdf); toast("PDF terunduh"); } catch { toast("PDF belum siap, coba lagi sebentar."); void siapkanPdf(); }
  }

  return (
    <>
      <Band>
        <div className="hero">
          <BalikAlat />
          <h1>Hitung pesangon PHK</h1>
          <p>Perkiraan hak minimal. Aturan dipilih otomatis menurut tanggal PHK.</p>
        </div>
      </Band>
      <main className="page">
        <div className="ps-wrap">
          <section className="card form">
            <Seg label="Status kerja" value={f.mode} onChange={(v) => set({ mode: v })} opsi={[{ v: "tetap", l: "Pekerja tetap" }, { v: "pkwt", l: "Pekerja kontrak (PKWT)" }]} />
            {diri?.masuk && f.masuk !== diri.masuk && (
              <button type="button" className="todo" style={{ border: 0, cursor: "pointer", textAlign: "left" }} onClick={() => set({ masuk: diri.masuk as string })}>
                <Ikon n="user" s={18} /><span className="small">Isi tanggal masuk dari data saya: <b>{tglID(diri.masuk)}</b></span>
              </button>
            )}
            <div className="two">
              <div className="fld"><label className="f" htmlFor="masuk">{f.mode === "pkwt" ? "Tanggal mulai kontrak" : "Tanggal mulai kerja"}</label><input id="masuk" type="date" value={f.masuk} onChange={(e) => set({ masuk: e.target.value })} /></div>
              <div className="fld"><label className="f" htmlFor="phk">{f.mode === "pkwt" ? "Tanggal kontrak berakhir" : "Tanggal PHK"}</label><input id="phk" type="date" value={f.phk} onChange={(e) => set({ phk: e.target.value })} /></div>
            </div>
            {salahTgl && <div className="err">Tanggal PHK tidak boleh sebelum tanggal mulai kerja.</div>}
            <div className="fld">
              <label className="f" htmlFor="upah">Upah pokok per bulan</label>
              <InputRp id="upah" value={f.pokok} onChange={(v) => set({ pokok: v })} placeholder="cth. 2.740.308" />
              <div className="chips wrap" style={{ marginTop: 8 }}>
                {UPAH_ACUAN.map((u) => <button key={u.l} type="button" className={"chip" + (f.pokok === u.v ? " on" : "")} onClick={() => set({ pokok: u.v })}>{u.l}</button>)}
              </div>
              <p className="hint" style={{ marginTop: 6 }}>Pakai upah terakhir sebelum PHK, sesuai slip gaji.</p>
            </div>
            <div className="fld">
              <label className="f" htmlFor="tmk">Tunjangan masa kerja (tunjangan tetap) per bulan</label>
              <InputRp id="tmk" value={f.tmk} onChange={(v) => set({ tmk: v })} placeholder="0 bila belum ada" />
              {f.pokok > 0 && <p className="hint" style={{ marginTop: 6 }}>Upah sebulan untuk pesangon = {rp(f.pokok)} + {rp(f.tmk)} = <b>{rp(upah)}</b>.</p>}
            </div>

            {f.mode === "tetap" ? (
              <>
                <div className="fld">
                  <label className="f" htmlFor="alasan">Alasan PHK</label>
                  <select id="alasan" value={a.id} onChange={(e) => set({ alasan: e.target.value })}>
                    {grup.map((g) => (
                      <optgroup key={g} label={g}>
                        {L.filter((x) => x.g === g).map((x) => <option key={x.id} value={x.id}>{x.l}</option>)}
                      </optgroup>
                    ))}
                  </select>
                  {a.cat && <p className="hint" style={{ marginTop: 6 }}>{a.cat}</p>}
                  {rezim === "uu27" && a.g === "Kondisi perusahaan" && <p className="hint" style={{ marginTop: 6 }}>Efisiensi bukan lagi alasan PHK tersendiri di UU 27/2026. Jika perusahaan beralasan efisiensi, segera hubungi pengurus.</p>}
                </div>
                {a.pisah && (
                  <div className="fld">
                    <label className="f" htmlFor="pisah">Uang pisah menurut PK/PP/PKB</label>
                    <InputRp id="pisah" value={f.pisah} onChange={(v) => set({ pisah: v })} placeholder={rezim === "uu27" ? "kosongkan bila tidak diatur" : "isi sesuai PKB"} />
                    <p className="hint" style={{ marginTop: 6 }}>{rezim === "uu27" ? "Bila tidak diatur di PK/PP/PKB, paling sedikit 1 bulan upah (Pasal 233)." : "Besarnya mengikuti PK/PP/PKB."}</p>
                  </div>
                )}
                <details className="lanjut" open={f.cuti > 0 || f.ongkos > 0 || f.lain > 0}>
                  <summary>Uang penggantian hak (cuti, ongkos pulang, dll.)</summary>
                  <div className="form" style={{ marginTop: 12 }}>
                    <div className="two">
                      <div className="fld"><label className="f" htmlFor="cuti">Sisa cuti tahunan (hari)</label><input id="cuti" type="number" min={0} max={60} inputMode="numeric" value={f.cuti || ""} placeholder="0" onChange={(e) => set({ cuti: Math.max(0, Math.min(60, Number(e.target.value) || 0)) })} /></div>
                      <div className="fld"><span className="f lbl-f">Pola kerja</span><Seg label="Pola kerja" value={f.pola} onChange={(v) => set({ pola: v })} opsi={[{ v: 5, l: "5 hari" }, { v: 6, l: "6 hari" }]} /></div>
                    </div>
                    <p className="hint" style={{ marginTop: -4 }}>Upah sehari = upah sebulan ÷ {f.pola === 6 ? 25 : 21}{upah ? ` = ${rp(upah / (f.pola === 6 ? 25 : 21))}` : ""}.</p>
                    <div className="fld"><label className="f" htmlFor="ongkos">Ongkos pulang ke tempat diterima kerja</label><InputRp id="ongkos" value={f.ongkos} onChange={(v) => set({ ongkos: v })} /></div>
                    <div className="fld"><label className="f" htmlFor="lain">Hak lain menurut PK/PP/PKB</label><InputRp id="lain" value={f.lain} onChange={(v) => set({ lain: v })} /></div>
                  </div>
                </details>
              </>
            ) : (
              <p className="hint">Pekerja kontrak (PKWT) yang kontraknya berakhir berhak atas uang kompensasi bila masa kerjanya minimal 1 bulan. Jika kontrak diputus sebelum waktunya, ada hak lain: konsultasikan dengan pengurus.</p>
            )}
          </section>

          <aside className="ps-side">
            <section className="card ps-hasil" aria-live="polite">
              {f.mode === "tetap" && f.phk && (
                <div className="ps-rezim">
                  <span className={"tag" + (rezim === "uu27" ? " ok" : " g")}>{NAMA_REZIM[rezim]}</span>
                  <span className="hint">PHK {rezim === "uu27" ? "sejak" : "sebelum"} {tglID(TGL_UU27)}</span>
                </div>
              )}
              {!lengkap ? (
                <>
                  <h2>Hasil perhitungan</h2>
                  <p className="hint">Isi tanggal mulai kerja, tanggal {f.mode === "pkwt" ? "kontrak berakhir" : "PHK"}, dan upah. Hasil langsung muncul di sini.</p>
                </>
              ) : f.mode === "pkwt" ? (
                K && (
                  <>
                    <div className="ps-mk"><span>Masa kontrak</span><b>{teksMasa(K.mk)}</b></div>
                    <div className="ps-row">
                      <div><b>Uang kompensasi PKWT</b><small>{K.bulan >= 1 ? `${String(K.bulan).replace(".", ",")} bulan ÷ 12 × upah` : "masa kerja kurang dari 1 bulan"}{upah ? ` × ${rp(upah)}` : ""}</small><small className="dsr">PP 35/2021 Pasal 15–16, dipakai sampai terbit PP pelaksana UU 27/2026</small></div>
                      <b>{rp(K.rp)}</b>
                    </div>
                    <div className="lb-total"><span>Perkiraan diterima</span><b>{rp(K.rp)}</b></div>
                  </>
                )
              ) : (
                H?.mk && (
                  <>
                    <div className="ps-mk"><span>Masa kerja</span><b>{teksMasa(H.mk)}</b></div>
                    <div className="ps-alasan small"><b>{a.l}</b> · {a.pasal}</div>
                    {H.baris.length === 0 ? (
                      <p className="hint">Tidak ada komponen yang dihitung untuk alasan ini.</p>
                    ) : H.baris.map((b) => (
                      <div key={b.k} className="ps-row">
                        <div><b>{b.k}</b><small>{b.rumus}{bulanUpah(b.rumus)}</small>{b.dasar && <small className="dsr">{b.dasar}</small>}</div>
                        <b>{rp(b.rp)}</b>
                      </div>
                    ))}
                    <div className="lb-total"><span>Perkiraan total hak minimal</span><b>{rp(H.total)}</b></div>
                    {!upah && <p className="hint">Isi upah agar keluar nominal rupiahnya.</p>}
                  </>
                )
              )}
              {lengkap && upah > 0 && (
                <div className="btns">
                  <button className="btn wa s" onClick={kirim}><Ikon n="wa" s={16} />Kirim PDF</button>
                  <button className="btn s" onClick={unduhHasil}><Ikon n="down" s={16} />Unduh PDF</button>
                </div>
              )}
            </section>

            <details className="card lanjut info">
              <summary>Penting dibaca</summary>
              <ul className="small">
                <li>Ini <b>hak minimal</b> menurut undang-undang. Bila PK, peraturan perusahaan, atau PKB mengatur lebih baik, yang lebih baik yang berlaku.</li>
                <li>PHK sejak 28 Oktober 2026 memakai UU No. 27 Tahun 2026 (pengali 0,5 dihapus). PHK sebelum tanggal itu memakai PP No. 35 Tahun 2021.</li>
                <li>Tabel dasar: uang pesangon 1–9 bulan upah, uang penghargaan masa kerja 2–10 bulan upah mulai masa kerja 3 tahun.</li>
                <li>PHK wajib dirundingkan lebih dulu. Pekerja boleh menolak dan menempuh bipartit, mediasi, lalu Pengadilan Hubungan Industrial.</li>
                <li>Pajak penghasilan atas pesangon tidak dihitung di sini.</li>
                <li>Alat bantu ini bukan nasihat hukum. Untuk kasus nyata, hubungi pengurus SBTP-FSBI lewat menu Keluhan.</li>
              </ul>
            </details>
          </aside>
        </div>
      </main>
      <NavPublik />
    </>
  );
}
