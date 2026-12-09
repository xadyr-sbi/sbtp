"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Band, NavPublik } from "@/components/Publik";
import { Ikon, toast, Sheet } from "@/components/ui";
import { sb } from "@/lib/supabase/client";
import { num, waLink } from "@/lib/fmt";
import { kompresFoto } from "@/lib/foto";
import { seenSet, tandaiSeen } from "@/lib/umkmSeen";
import type { Karyawan } from "@/lib/types";

type Jual = {
  id: string; user_id: string; penjual: string | null; dept: string | null;
  judul: string; deskripsi: string | null; harga: number | null; wa: string | null;
  foto1: string | null; foto2: string | null; dilihat: number | null; created_at: string;
  umkm_komentar?: { count: number }[];
};
type Kom = { id: string; user_id: string; nama: string | null; teks: string; created_at: string };

function fotoUrl(path: string | null) {
  if (!path) return "";
  return sb().storage.from("umkm").getPublicUrl(path).data.publicUrl;
}

export default function UMKM() {
  const router = useRouter();
  const [siap, setSiap] = useState(false);
  const [uid, setUid] = useState("");
  const [diri, setDiri] = useState<Karyawan | null>(null);
  const [pnama, setPnama] = useState("");
  const [list, setList] = useState<Jual[]>([]);

  // form pasang
  const [buka, setBuka] = useState(false);
  const [judul, setJudul] = useState("");
  const [harga, setHarga] = useState("");
  const [wa, setWa] = useState("");
  const [desk, setDesk] = useState("");
  const [f1, setF1] = useState<File | null>(null);
  const [f2, setF2] = useState<File | null>(null);
  const [kirim, setKirim] = useState(false);

  // detail + komentar
  const [detail, setDetail] = useState<Jual | null>(null);
  const [kom, setKom] = useState<Kom[]>([]);
  const [pesan, setPesan] = useState("");
  const [lihat, setLihat] = useState("");

  async function muat() {
    const { data } = await sb().from("umkm").select("*, umkm_komentar(count)").order("created_at", { ascending: false });
    setList((data as Jual[]) || []);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) { router.replace("/masuk?ke=/umkm"); return; }
      setUid(user.id);
      const { data: p } = await sb().from("pengguna").select("peran,nama,no_staff").eq("user_id", user.id).maybeSingle();
      if (p?.nama) setPnama(p.nama);
      if (p?.no_staff) {
        const { data } = await sb().from("karyawan").select("*").eq("no_staff", p.no_staff).maybeSingle();
        if (data) setDiri(data as Karyawan);
      }
      await muat();
      setSiap(true);
    })();
  }, [router]);

  const milikSaya = list.filter((x) => x.user_id === uid).length;
  const penuh = milikSaya >= 2;

  async function unggah(file: File): Promise<string> {
    const blob = await kompresFoto(file);
    const path = `${uid}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb().storage.from("umkm").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    return path;
  }

  function tutupForm() {
    setBuka(false); setJudul(""); setHarga(""); setWa(""); setDesk(""); setF1(null); setF2(null);
  }

  async function pasang() {
    if (penuh) { toast("Maksimal 2 jualan. Hapus salah satu dulu."); return; }
    const h = parseInt(harga.replace(/\D/g, ""), 10);
    if (!judul.trim()) { toast("Isi judul jualan."); return; }
    if (!h) { toast("Isi harga."); return; }
    if (!f1) { toast("Tambahkan minimal 1 foto."); return; }
    setKirim(true);
    try {
      const p1 = await unggah(f1);
      const p2 = f2 ? await unggah(f2) : null;
      const { error } = await sb().from("umkm").insert({
        penjual: diri?.nama || pnama || "Anggota", dept: diri?.dept || null, no_staff: diri?.no_staff || null,
        judul: judul.trim(), deskripsi: desk.trim() || null, harga: h,
        wa: (wa || diri?.telp || "").trim() || null, foto1: p1, foto2: p2,
      });
      if (error) {
        toast(error.message.includes("Maksimal") ? "Maksimal 2 jualan. Hapus salah satu dulu." : "Gagal memasang jualan.");
        setKirim(false); return;
      }
      toast("Jualan dipasang."); tutupForm(); await muat();
    } catch {
      toast("Gagal mengunggah foto. Coba lagi.");
    }
    setKirim(false);
  }

  async function hapus(x: Jual) {
    if (!confirm(`Hapus jualan "${x.judul}"?`)) return;
    await sb().from("umkm").delete().eq("id", x.id);
    const paths = [x.foto1, x.foto2].filter(Boolean) as string[];
    if (paths.length) await sb().storage.from("umkm").remove(paths);
    toast("Jualan dihapus.");
    if (detail?.id === x.id) setDetail(null);
    await muat();
  }

  async function bukaDetail(x: Jual) {
    setDetail(x); setKom([]); setPesan("");
    const { data } = await sb().from("umkm_komentar").select("id,user_id,nama,teks,created_at").eq("umkm_id", x.id).order("created_at");
    setKom((data as Kom[]) || []);
  }

  async function kirimKom() {
    if (!detail || !pesan.trim()) return;
    const teks = pesan.trim();
    setPesan("");
    const { error } = await sb().from("umkm_komentar").insert({ umkm_id: detail.id, nama: diri?.nama || pnama || "Anggota", teks });
    if (error) { toast("Gagal mengirim komentar."); setPesan(teks); return; }
    const { data } = await sb().from("umkm_komentar").select("id,user_id,nama,teks,created_at").eq("umkm_id", detail.id).order("created_at");
    setKom((data as Kom[]) || []);
    muat();
  }

  // klik foto: buka layar penuh + (sekali per orang, bukan penjual) tandai terlihat & tambah hitungan
  function bukaFoto(j: Jual, url: string) {
    setLihat(url);
    if (j.user_id === uid) return;
    if (tandaiSeen(j.id)) {
      sb().rpc("umkm_dilihat", { p_id: j.id }).then(() => {}, () => {});
      setList((L) => L.map((k) => (k.id === j.id ? { ...k, dilihat: (k.dilihat || 0) + 1 } : k)));
      setDetail((d) => (d && d.id === j.id ? { ...d, dilihat: (d.dilihat || 0) + 1 } : d));
    }
  }

  const jumlahKom = (x: Jual) => x.umkm_komentar?.[0]?.count ?? 0;

  return (
    <>
      <Band />
      <main className="page" style={{ maxWidth: 560 }}>
        <div className="row-h"><h1>UMKM Anggota</h1><button className="btn p" onClick={() => setBuka(true)} disabled={penuh}><Ikon n="plus" s={16} />Pasang jualan</button></div>
        <p className="hint">Lapak jual-beli sesama anggota. Maksimal 2 jualan per anggota{penuh ? " — hapus salah satu untuk menambah." : "."}</p>

        {!siap ? (
          <p className="memuat"><span className="spin" /> Memuat…</p>
        ) : list.length === 0 ? (
          <p className="empty">Belum ada jualan. Jadilah yang pertama memasang!</p>
        ) : (
          list.map((x) => (
            <section className="card umkm-c" key={x.id}>
              {(x.foto1 || x.foto2) && (
                <div className="umkm-ph">
                  {x.foto1 && <img src={fotoUrl(x.foto1)} alt="" loading="lazy" onClick={() => bukaFoto(x, fotoUrl(x.foto1))} />}
                  {x.foto2 && <img src={fotoUrl(x.foto2)} alt="" loading="lazy" onClick={() => bukaFoto(x, fotoUrl(x.foto2))} />}
                </div>
              )}
              <div className="umkm-jt" onClick={() => bukaDetail(x)} role="button">{x.judul}</div>
              <div className="hrg">Rp {num(x.harga || 0)}</div>
              <div className="small mut">{x.penjual}{x.dept ? ` · ${x.dept}` : ""}</div>
              {x.deskripsi && <p className="small" style={{ margin: 0 }}>{x.deskripsi}</p>}
              <div className="row-h" style={{ marginTop: 2 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <button className="btn s" onClick={() => bukaDetail(x)}><Ikon n="chat" s={15} />{jumlahKom(x)} komentar</button>
                  <span className="small mut">{x.dilihat || 0} dilihat</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {x.user_id === uid && <button className="btn s x" onClick={() => hapus(x)}>Hapus</button>}
                  {waLink(x.wa) && <a className="btn wa s" href={waLink(x.wa)} target="_blank" rel="noopener">Hubungi penjual</a>}
                </div>
              </div>
            </section>
          ))
        )}
      </main>

      {/* Form pasang jualan */}
      <Sheet open={buka} onClose={tutupForm} title="Pasang jualan">
        <p className="hint" style={{ marginTop: 0 }}>Maksimal 2 jualan aktif per anggota. Untuk menambah, hapus salah satu jualan lama dulu.</p>
        <label className="f">Judul jualan</label>
        <input className="inp" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="cth. Keripik Tempe Pedas" maxLength={80} />
        <label className="f">Harga (Rp)</label>
        <input className="inp" value={harga} onChange={(e) => setHarga(e.target.value)} inputMode="numeric" placeholder="cth. 15000" />
        <label className="f">No. WhatsApp {diri?.telp ? "(kosongkan = pakai nomor Anda)" : ""}</label>
        <input className="inp" value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel" placeholder={diri?.telp || "cth. 0812…"} />
        <label className="f">Foto (maks. 2)</label>
        <div className="umkm-upl">
          <label className="umkm-box">{f1 ? <img src={URL.createObjectURL(f1)} alt="" /> : <span>+ Foto 1</span>}<input type="file" accept="image/*" hidden onChange={(e) => setF1(e.target.files?.[0] || null)} /></label>
          <label className="umkm-box">{f2 ? <img src={URL.createObjectURL(f2)} alt="" /> : <span>+ Foto 2</span>}<input type="file" accept="image/*" hidden onChange={(e) => setF2(e.target.files?.[0] || null)} /></label>
        </div>
        <label className="f">Deskripsi</label>
        <textarea className="inp" rows={3} value={desk} onChange={(e) => setDesk(e.target.value)} placeholder="Ceritakan produk, stok, cara pesan…" />
        <button className="btn p full" style={{ marginTop: 14 }} onClick={pasang} disabled={kirim}>{kirim ? <span className="spin" /> : "Pasang jualan"}</button>
      </Sheet>

      {/* Detail + komentar */}
      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.judul}>
        {detail && (
          <>
            {(detail.foto1 || detail.foto2) && (
              <div className="umkm-ph" style={{ marginBottom: 12 }}>
                {detail.foto1 && <img src={fotoUrl(detail.foto1)} alt="" style={{ height: 170 }} onClick={() => bukaFoto(detail, fotoUrl(detail.foto1))} />}
                {detail.foto2 && <img src={fotoUrl(detail.foto2)} alt="" style={{ height: 170 }} onClick={() => bukaFoto(detail, fotoUrl(detail.foto2))} />}
              </div>
            )}
            <div className="hrg" style={{ fontSize: 20 }}>Rp {num(detail.harga || 0)}</div>
            <div className="small mut">Penjual: <b style={{ color: "var(--ink)" }}>{detail.penjual}</b>{detail.dept ? ` · ${detail.dept}` : ""}</div>
            <div className="small mut" style={{ marginBottom: 10 }}>{detail.dilihat || 0} orang melihat</div>
            {waLink(detail.wa) && <a className="btn wa" href={waLink(detail.wa)} target="_blank" rel="noopener"><Ikon n="chat" s={16} />Hubungi penjual (WhatsApp)</a>}
            {detail.deskripsi && <p className="small" style={{ whiteSpace: "pre-wrap", marginTop: 12 }}>{detail.deskripsi}</p>}
            {detail.user_id === uid && <button className="btn s x" style={{ marginTop: 10 }} onClick={() => hapus(detail)}>Hapus jualan ini</button>}

            <h3 style={{ marginTop: 18 }}>Komentar ({kom.length})</h3>
            {kom.length === 0 && <p className="small mut">Belum ada komentar.</p>}
            {kom.map((k) => (
              <div className="cmt" key={k.id}>
                <b>{k.nama || "Anggota"}{k.user_id === detail.user_id ? " (penjual)" : ""}</b>
                <p>{k.teks}</p>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <textarea className="inp" rows={1} style={{ flex: 1 }} value={pesan} onChange={(e) => setPesan(e.target.value)} placeholder="Tulis komentar…" />
              <button className="btn p" onClick={kirimKom} disabled={!pesan.trim()}>Kirim</button>
            </div>
          </>
        )}
      </Sheet>

      {lihat && (
        <div className="lightbox" onClick={() => setLihat("")} role="dialog" aria-label="Foto layar penuh">
          <img src={lihat} alt="" />
          <button className="lb-x" onClick={() => setLihat("")} aria-label="Tutup">✕</button>
        </div>
      )}

      <NavPublik />
    </>
  );
}
