"use client";

import { useEffect, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon } from "@/components/ui";
import { InputRp, Seg, BalikAlat, bagikanTeks, simpanLokal, bacaLokal } from "@/components/Alat";
import { sb } from "@/lib/supabase/client";
import { useOrg } from "@/lib/data";
import { cetak, kop } from "@/lib/cetak";
import { esc, rp, tglID } from "@/lib/fmt";
import {
  ALASAN, NAMA_REZIM, TGL_UU27, UPAH_ACUAN, hitungPesangon, isoD, kompensasiPkwt, rezimDari, teksMasa, type Pola,
} from "@/lib/alat";

const KUNCI = "sbtp-pesangon-v1";
type F = { mode: "tetap" | "pkwt"; masuk: string; phk: string; upah: number; alasan: string; pola: Pola; cuti: number; ongkos: number; lain: number; pisah: number };
const AWAL: F = { mode: "tetap", masuk: "", phk: "", upah: 0, alasan: "tutup", pola: 5, cuti: 0, ongkos: 0, lain: 0, pisah: 0 };

export default function HitungPesangon() {
  const [f, setF] = useState<F>(AWAL);
  const [siap, setSiap] = useState(false);
  const [diri, setDiri] = useState<{ nama: string; masuk: string | null } | null>(null);
  const { org } = useOrg();
  const set = (p: Partial<F>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    const x = bacaLokal<F>(KUNCI);
    setF({ ...AWAL, phk: isoD(new Date()), ...(x || {}) });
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
  useEffect(() => { if (siap) simpanLokal(KUNCI, f); }, [f, siap]);

  const rezim = f.phk ? rezimDari(f.phk) : "uu27";
  const L = ALASAN[rezim];
  const H = f.masuk && f.phk ? hitungPesangon({ ...f, pisah: f.pisah || null }) : null;
  const a = H?.alasan || L.find((x) => x.id === f.alasan) || L[0];
  const K = f.mode === "pkwt" && f.masuk && f.phk ? kompensasiPkwt(f.masuk, f.phk, f.upah) : null;
  const salahTgl = !!f.masuk && !!f.phk && f.phk < f.masuk;
  const grup = [...new Set(L.map((x) => x.g))];
  const lengkap = !!f.masuk && !!f.phk && !salahTgl;

  const bulanUpah = (r: string) => (/× pengali/.test(r) && f.upah ? ` × ${rp(f.upah)}` : "");

  function teksHasil() {
    if (f.mode === "pkwt" && K) {
      return `*Perkiraan uang kompensasi PKWT*\nMasa kontrak: ${teksMasa(K.mk)} (${tglID(f.masuk)} – ${tglID(f.phk)})\nUpah: ${rp(f.upah)}\nKompensasi: ${String(K.bulan).replace(".", ",")} ÷ 12 × upah = *${rp(K.rp)}*\n_Dihitung dengan Tools SBTP-FSBI: ${location.origin}/tools/pesangon_`;
    }
    if (!H?.mk) return "";
    return `*Perkiraan pesangon PHK*\nAlasan: ${a.l}\nAturan: ${NAMA_REZIM[H.rezim]} (${a.pasal})\nMasa kerja: ${teksMasa(H.mk)}\nUpah: ${rp(f.upah)}\n\n` +
      H.baris.map((b) => `• ${b.k}: ${b.rumus}${bulanUpah(b.rumus)} = ${rp(b.rp)}`).join("\n") +
      `\n\n*Total: ${rp(H.total)}*\n_Hak minimal menurut undang-undang; PKB yang lebih baik tetap berlaku. Dihitung dengan Tools SBTP-FSBI: ${location.origin}/tools/pesangon_`;
  }
  function cetakHasil() {
    const isi = f.mode === "pkwt" && K
      ? `<table class="bx"><tr><th>Komponen</th><th>Perhitungan</th><th>Jumlah</th></tr><tr><td>Uang kompensasi PKWT</td><td>${String(K.bulan).replace(".", ",")} bulan ÷ 12 × ${rp(f.upah)}</td><td style="text-align:right">${rp(K.rp)}</td></tr></table>`
      : H?.mk
        ? `<table class="bx"><tr><th>Komponen</th><th>Perhitungan</th><th>Dasar</th><th>Jumlah</th></tr>${H.baris.map((b) => `<tr><td>${esc(b.k)}</td><td>${esc(b.rumus + bulanUpah(b.rumus))}</td><td>${esc(b.dasar || "")}</td><td style="text-align:right">${rp(b.rp)}</td></tr>`).join("")}<tr><th colspan="3">Jumlah</th><th style="text-align:right">${rp(H.total)}</th></tr></table>`
        : "";
    const mk = f.mode === "pkwt" ? K?.mk : H?.mk;
    cetak(`<div class="paper">${kop(org)}<h4>PERKIRAAN ${f.mode === "pkwt" ? "UANG KOMPENSASI PKWT" : "HAK PESANGON PHK"}</h4>
      <table class="hd"><tr><td>Mulai kerja</td><td>: ${esc(tglID(f.masuk))}</td></tr><tr><td>${f.mode === "pkwt" ? "Kontrak berakhir" : "Tanggal PHK"}</td><td>: ${esc(tglID(f.phk))}</td></tr><tr><td>Masa kerja</td><td>: ${mk ? esc(teksMasa(mk)) : "-"}</td></tr><tr><td>Upah sebulan</td><td>: ${rp(f.upah)}</td></tr>${f.mode === "tetap" ? `<tr><td>Alasan PHK</td><td>: ${esc(a.l)}</td></tr><tr><td>Aturan</td><td>: ${esc(NAMA_REZIM[rezim])}</td></tr>` : ""}</table>
      ${isi}
      <p class="tem">Perkiraan hak minimal menurut peraturan perundang-undangan. Bila perjanjian kerja, peraturan perusahaan, atau PKB mengatur lebih baik, ketentuan yang lebih baik yang berlaku. Dihitung dengan Tools SBTP-FSBI; bukan nasihat hukum.</p></div>`);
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
              <label className="f" htmlFor="upah">Upah sebulan (upah pokok + tunjangan tetap)</label>
              <InputRp id="upah" value={f.upah} onChange={(v) => set({ upah: v })} placeholder="cth. 2.740.308" />
              <div className="chips wrap" style={{ marginTop: 8 }}>
                {UPAH_ACUAN.map((u) => <button key={u.l} type="button" className={"chip" + (f.upah === u.v ? " on" : "")} onClick={() => set({ upah: u.v })}>{u.l}</button>)}
              </div>
              <p className="hint" style={{ marginTop: 6 }}>Pakai upah terakhir sebelum PHK, sesuai slip gaji.</p>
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
                    <p className="hint" style={{ marginTop: -4 }}>Upah sehari = upah sebulan ÷ {f.pola === 6 ? 25 : 21}{f.upah ? ` = ${rp(f.upah / (f.pola === 6 ? 25 : 21))}` : ""}.</p>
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
                      <div><b>Uang kompensasi PKWT</b><small>{K.bulan >= 1 ? `${String(K.bulan).replace(".", ",")} bulan ÷ 12 × upah` : "masa kerja kurang dari 1 bulan"}{f.upah ? ` · upah ${rp(f.upah)}` : ""}</small><small className="dsr">PP 35/2021 Pasal 15–16, dipakai sampai terbit PP pelaksana UU 27/2026</small></div>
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
                    {!f.upah && <p className="hint">Isi upah agar keluar nominal rupiahnya.</p>}
                  </>
                )
              )}
              {lengkap && f.upah > 0 && (
                <div className="btns">
                  <button className="btn wa s" onClick={() => bagikanTeks(teksHasil())}><Ikon n="wa" s={16} />Bagikan</button>
                  <button className="btn s" onClick={cetakHasil}><Ikon n="print" s={16} />Cetak</button>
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
