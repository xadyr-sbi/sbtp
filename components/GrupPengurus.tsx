"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { toast } from "@/components/ui";

type G = { no: number; nama: string; link: string };

export default function GrupPengurus() {
  const [rows, setRows] = useState<G[] | null>(null);
  const [ada, setAda] = useState(true);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    sb().from("grup_wa").select("no,nama,link").order("no").then(({ data, error }) => {
      if (error) { setAda(false); return; }
      const m = new Map((data || []).map((r: { no: number; nama: string | null; link: string | null }) => [r.no, r]));
      setRows(Array.from({ length: 6 }, (_, i) => ({ no: i + 1, nama: m.get(i + 1)?.nama || "", link: m.get(i + 1)?.link || "" })));
    });
  }, []);

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rows) return;
    const f = new FormData(e.currentTarget);
    const payload = rows.map((r) => ({
      no: r.no,
      nama: String(f.get("n" + r.no) || "").trim() || null,
      link: String(f.get("l" + r.no) || "").trim() || null,
      updated_at: new Date().toISOString(),
    }));
    const bad = payload.find((p) => p.link && !/^https:\/\/chat\.whatsapp\.com\//i.test(p.link));
    if (bad) { toast(`Link grup ${bad.no} harus berupa https://chat.whatsapp.com/…`); return; }
    setSibuk(true);
    const { error } = await sb().from("grup_wa").upsert(payload, { onConflict: "no" });
    setSibuk(false);
    if (error) { toast("Gagal menyimpan: " + error.message); return; }
    toast("Grup WhatsApp disimpan.");
  }

  if (!ada) return (
    <section className="card"><h2>Grup WhatsApp anggota</h2>
      <p className="hint">Fitur grup belum aktif. Buka <a href="#database">pembaruan database</a> terlebih dahulu, lalu buka ulang halaman ini.</p>
    </section>
  );
  if (!rows) return <p role="status">Memuat grup…</p>;

  return (
    <section className="card">
      <h2>Grup WhatsApp anggota</h2>
      <form className="form" onSubmit={simpan}>
      <p className="lead">Isi nama &amp; link undangan ke-6 grup. Anggota yang login akan diarahkan ke salah satunya. Link disimpan aman — <b>tidak tampil ke non-anggota</b>. Kosongkan baris yang belum dipakai.</p>
      {rows.map((r) => (
        <div className="two" key={r.no} style={{ alignItems: "end" }}>
          <div className="fld"><label className="f" htmlFor={"n" + r.no}>Nama grup {r.no}</label><input id={"n" + r.no} name={"n" + r.no} defaultValue={r.nama} placeholder={"ANGGOTA F-SBI GWI " + r.no} /></div>
          <div className="fld"><label className="f" htmlFor={"l" + r.no}>Link grup {r.no}</label><input id={"l" + r.no} name={"l" + r.no} defaultValue={r.link} placeholder="https://chat.whatsapp.com/…" inputMode="url" /></div>
        </div>
      ))}
      <button className="btn p" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan grup"}</button>
      </form>
    </section>
  );
}

