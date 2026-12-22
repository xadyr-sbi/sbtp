"use client";

import { useState } from "react";
import { tglID, num, waLink } from "@/lib/fmt";
import type { Profil } from "@/lib/profil";
import type { Org } from "@/lib/types";
import { Ikon } from "./ui";

export default function ProfilSerikat({ p, org, anggota }: { p: Profil; org: Org; anggota?: number }) {
  const inti = p.pengurus.slice(0, 2);
  const lain = p.pengurus.slice(2);
  const grup: [string, typeof lain][] = [];
  lain.forEach((x) => { const g = grup.find((y) => y[0] === x.jabatan); if (g) g[1].push(x); else grup.push([x.jabatan, [x]]); });
  const misi = p.misi.split("\n").map((x) => x.trim()).filter(Boolean);
  const th = Number(p.umsk.at(-1)?.nilai.replace(/\D/g, "")) || 1;
  const [lihat, setLihat] = useState("");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <section className="card lift">
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <img src="/logo.png" alt="" style={{ width: 64, height: 64 }} />
          <div>
            <h2 style={{ fontSize: 19 }}>SBTP-FSBI {org.pt}</h2>
            <p className="small mut" style={{ margin: "2px 0 0" }}>Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen</p>
          </div>
        </div>
        <div className="grid2">
          <div className="stat"><b style={{ fontSize: 20 }}>{tglID(p.dibentuk)}</b><span>tanggal berdiri</span></div>
          <div className="stat"><b style={{ fontSize: 20 }}>{p.pembentuk} → {anggota ? num(anggota) : "…"}</b><span>anggota pembentuk → anggota aktif kini</span></div>
        </div>
        <p className="small mut" style={{ margin: 0 }}>Tercatat di instansi ketenagakerjaan dengan Nomor Bukti Pencatatan {org.bukti}.</p>
      </section>

      {(p.visi || misi.length > 0) && (
        <section className="card">
          {p.visi && <><h2>Visi</h2><p style={{ margin: 0 }}>{p.visi}</p></>}
          {misi.length > 0 && <><h2>Misi</h2><ol style={{ margin: 0, paddingLeft: 20 }}>{misi.map((m, i) => <li key={i} style={{ margin: "4px 0" }}>{m}</li>)}</ol></>}
        </section>
      )}

      <section className="card">
        <div className="row-h"><h2>Pengurus</h2><span className="small mut">Periode {p.periode}</span></div>
        <div className="grid2 pg-inti">
          {inti.map((x) => (
            <figure key={x.nama} style={{ margin: 0, background: "var(--red)", color: "#fff", borderRadius: 16, overflow: "hidden" }}>
              {x.foto && <img src={x.foto} alt={x.nama} onClick={() => setLihat(x.foto || "")} style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", display: "block", cursor: "zoom-in" }} />}
              <figcaption style={{ padding: "8px 10px 10px" }}><span style={{ display: "block", fontSize: 12, color: "#ffd400", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".04em" }}>{x.jabatan}</span><b style={{ fontSize: 15 }}>{x.nama}</b></figcaption>
            </figure>
          ))}
        </div>
        <div className="pg-grups">
        {grup.map(([jab, L]) => (
          <div key={jab}>
            <h3 style={{ margin: "6px 0 8px" }}>{jab}</h3>
            <div className="grid2 pg-grup">
              {L.map((x) => (
                <figure key={x.nama} style={{ margin: 0, display: "flex", gap: 10, alignItems: "center", background: "var(--sand)", borderRadius: 14, padding: 8 }}>
                  {x.foto ? <img src={x.foto} alt={x.nama} onClick={() => setLihat(x.foto || "")} style={{ width: 52, height: 68, objectFit: "cover", borderRadius: 10, flex: "none", cursor: "zoom-in" }} /> : <span style={{ width: 52, height: 68, borderRadius: 10, background: "var(--line)", flex: "none" }} />}
                  <figcaption className="small" style={{ fontWeight: 700, lineHeight: 1.25 }}>{x.nama}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
        </div>
      </section>

      <h2 style={{ marginTop: 4 }}>Hasil perjuangan</h2>
      {p.capaian.map((c, i) => (
        <section key={i} className="card">
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span className="ico r" style={{ fontSize: 16 }}>{i + 1}</span>
            <div style={{ flex: 1 }}>
              <h2>{c.judul}</h2>
              <p className="small" style={{ margin: "6px 0 0" }}>{c.ringkas}</p>
            </div>
          </div>
          {c.poin.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{c.poin.map((x) => <span key={x} className="tag" style={{ fontSize: 13, padding: "5px 10px" }}>{x}</span>)}</div>
          )}
        </section>
      ))}

      <section className="card">
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span className="ico r" style={{ fontSize: 16 }}>{p.capaian.length + 1}</span>
          <div style={{ flex: 1 }}>
            <h2>{p.umskJudul}</h2>
            <p className="small" style={{ margin: "6px 0 0" }}>{p.umskRingkas}</p>
          </div>
        </div>
        <div className="bars">
          {p.umsk.map((u) => {
            const v = Number(u.nilai.replace(/\D/g, "")) || 0;
            return (
              <div key={u.tahun}>
                <div className="top"><span><b>UMSK {u.tahun}</b>{u.ket ? ` · ${u.ket}` : ""}</span><span style={{ color: "var(--ink)", fontWeight: 700 }}>{u.nilai}</span></div>
                <div className="tr" style={{ height: 12 }}><i style={{ width: `${(v / th) * 100}%`, background: "linear-gradient(90deg,#c8102e,#f5c400)" }} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2 style={{ color: "var(--red2)" }}>Hubungi sekretariat</h2>
        {org.alamat && <p className="small" style={{ margin: 0, color: "var(--mut)" }}>{org.alamat}</p>}
        <div className="btns">
          {org.wa && <a className="btn wa" href={waLink(org.wa)} target="_blank" rel="noopener"><Ikon n="wa" s={18} />WhatsApp</a>}
          {org.email && <a className="btn" href={`mailto:${org.email}`} style={{ background: "var(--sand)", color: "var(--ink)", borderColor: "var(--line)" }}>Email</a>}
          {p.tiktok && <a className="btn" href={`https://www.tiktok.com/@${p.tiktok.replace(/^@/, "")}`} target="_blank" rel="noopener" style={{ background: "var(--sand)", color: "var(--ink)", borderColor: "var(--line)" }}>TikTok @{p.tiktok.replace(/^@/, "")}</a>}
        </div>
      </section>

      {lihat && (
        <div className="lightbox" onClick={() => setLihat("")} role="dialog" aria-label="Foto layar penuh">
          <img src={lihat} alt="" />
          <button className="lb-x" onClick={() => setLihat("")} aria-label="Tutup">✕</button>
        </div>
      )}
    </div>
  );
}
