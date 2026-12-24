"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { Ikon, toast } from "@/components/ui";

type Grup = { no: number; nama: string | null; link: string | null };
type Milik = { grup: number; status: string };

export function GrupWA({ noStaff }: { noStaff?: string }) {
  const [list, setList] = useState<Grup[]>([]);
  const [milik, setMilik] = useState<Milik | null>(null);
  const [ada, setAda] = useState(true);
  const [tanya, setTanya] = useState<"" | "awal" | "pilih">("");

  useEffect(() => {
    if (!noStaff) return;
    (async () => {
      const s = sb();
      const [g, m] = await Promise.all([
        s.from("grup_wa").select("no,nama,link").order("no"),
        s.from("anggota_grup").select("grup,status").eq("no_staff", noStaff).maybeSingle(),
      ]);
      if (g.error) { setAda(false); return; }
      setList((g.data as Grup[]) || []);
      setMilik((m.data as Milik) || null);
    })();
  }, [noStaff]);

  if (!noStaff || !ada) return null;
  const terisi = list.filter((x) => (x.link || "").trim());
  const bernama = list.filter((x) => (x.nama || "").trim() || (x.link || "").trim());
  if (!milik && !terisi.length) return null; // pengurus belum mengisi grup -> sembunyikan

  async function simpan(grup: number, status: "sudah" | "belum") {
    const { error } = await sb().from("anggota_grup")
      .upsert({ no_staff: noStaff, grup, status, updated_at: new Date().toISOString() }, { onConflict: "no_staff" });
    if (error) { toast("Gagal menyimpan pilihan grup. Coba lagi."); return false; }
    setMilik({ grup, status });
    setTanya("");
    return true;
  }
  async function belum() {
    // Utama: fungsi server membagi ke grup paling sedikit (seri = acak).
    const { data, error } = await sb().rpc("gabung_grup_otomatis");
    let grup = typeof data === "number" ? data : 0;
    if (error || !grup) {
      // Cadangan (kalau pembaruan database belum dijalankan): bagi merata via No. Staff.
      const kand = (terisi.length ? terisi : list).map((x) => x.no);
      const n = parseInt((noStaff || "").replace(/\D/g, ""), 10) || 0;
      grup = kand[n % kand.length];
      const ok = await simpan(grup, "belum");
      if (!ok) return;
    } else {
      setMilik({ grup, status: "belum" });
      setTanya("");
    }
    const link = list.find((x) => x.no === grup)?.link;
    if (link) window.open(link, "_blank", "noopener");
  }

  const g = milik ? list.find((x) => x.no === milik.grup) : null;

  return (
    <section className="card grup-card">
      <div className="row-h"><h2>Grup WhatsApp anggota</h2></div>
      <p className="small mut">
        {milik?.status !== "sudah" && "Yuk, gabung di grup WhatsApp resmi SBTP–FSBI agar tidak ketinggalan pengumuman penting, jadwal kegiatan, dan kabar terbaru dari pengurus. "}
        Cukup ikuti satu grup anggota, ya.
      </p>
      {milik ? (
        <>
          <p className="small">Grup Anda: <b>{g?.nama || `Grup ${milik.grup}`}</b></p>
          {g?.link
            ? <a className="btn wa" href={g.link} target="_blank" rel="noopener noreferrer"><Ikon n="wa" s={18} />Buka grup WhatsApp</a>
            : <p className="hint">Link grup Anda belum diisi pengurus. Hubungi pengurus.</p>}
          <button className="btn s" style={{ marginTop: 8 }} onClick={() => setTanya("awal")}>Pindah grup</button>
        </>
      ) : (
        <>
          <button className="btn wa" onClick={() => setTanya("awal")}><Ikon n="wa" s={18} />Gabung grup WhatsApp</button>
        </>
      )}

      {tanya && (
        <div className="grup-modal" role="dialog" aria-modal="true" onClick={() => setTanya("")}>
          <div className="grup-box" onClick={(e) => e.stopPropagation()}>
            {tanya === "awal" ? (
              <>
                <h3>Apakah Anda sudah tergabung di salah satu grup anggota?</h3>
                <div className="grup-aksi">
                  <button className="btn" onClick={() => setTanya("pilih")}>Sudah — saya pilih grupnya</button>
                  <button className="btn wa" onClick={belum}><Ikon n="wa" s={16} />Belum — carikan grup saya</button>
                </div>
                <button className="btn s grup-tutup" onClick={() => setTanya("")}>Batal</button>
              </>
            ) : (
              <>
                <h3>Pilih grup tempat Anda sudah bergabung:</h3>
                <div className="grup-list">
                  {bernama.map((x) => (
                    <button key={x.no} className="btn" onClick={() => simpan(x.no, "sudah")}>{x.nama || `Grup ${x.no}`}</button>
                  ))}
                </div>
                <button className="btn s grup-tutup" onClick={() => setTanya("awal")}>Kembali</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
