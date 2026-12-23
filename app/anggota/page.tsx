"use client";

import { downloadDriveUrl } from "@/app/tools/link-pdf/model";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase/client";
import { Ikon, toast, TombolSalin } from "@/components/ui";
import { PotongKta } from "@/components/PotongKta";
import { GrupWA } from "@/components/GrupWA";
import { ChatKeluhan } from "@/components/ChatKeluhan";
import { TombolNotif } from "@/components/TombolNotif";
import { TombolAkun } from "@/components/Akun";
import { TopNav } from "@/components/Publik";
import { STS, noAnggota, type Karyawan, type Keluhan, type Aduan, type Org } from "@/lib/types";
import { tglID, lokal } from "@/lib/fmt";
import { unduhKta } from "@/lib/kartuKta";

export default function HalAnggota() {
  const router = useRouter();
  const [k, setK] = useState<Karyawan | null>(null);
  const [foto, setFoto] = useState<string>("");
  const [kel, setKel] = useState<Keluhan[]>([]);
  const [adu, setAdu] = useState<Aduan[]>([]);
  const [pt, setPt] = useState("PT. Global Way Indonesia");
  const [orgData, setOrgData] = useState<Partial<Org>>({});
  const [err, setErr] = useState("");
  const [lihatNik, setLihatNik] = useState(false);
  const [potong, setPotong] = useState(false);

  async function simpanFoto(data: string) {
    if (!k) return;
    const { error } = await sb().from("foto").upsert({ no_staff: k.no_staff, data, updated_at: new Date().toISOString() }, { onConflict: "no_staff" });
    if (error) {
      toast(/row-level|policy|permission/i.test(error.message) ? "Fitur unggah foto belum aktif. Minta pengurus memasang pembaruan database." : "Foto gagal disimpan: " + error.message);
      return;
    }
    setFoto(data);
    setPotong(false);
    toast("Foto KTA tersimpan.");
  }

  useEffect(() => {
    (async () => {
      const s = sb();
      const { data: { user }, error: authError } = await s.auth.getUser();
      if (!user && authError && authError.name !== "AuthSessionMissingError") {
        setErr("Sesi belum dapat diperiksa. Periksa koneksi dan muat ulang halaman.");
        return;
      }
      if (!user) return router.replace("/masuk");
      // keanggotaan non-aktif / bukan anggota serikat: keluarkan sesi
      const { data: aktif, error: cekError } = await s.rpc("akun_aktif");
      if (cekError || aktif == null) { setErr("Status anggota belum dapat diperiksa. Muat ulang halaman."); return; }
      if (aktif === false) { await s.auth.signOut(); return router.replace("/masuk"); }
      const { data: p } = await s.from("pengguna").select("no_staff").eq("user_id", user.id).maybeSingle();
      if (!p?.no_staff) { setErr("Akun ini belum terhubung ke data anggota. Hubungi pengurus."); return; }
      const [a, b, c, d, o] = await Promise.all([
        s.from("karyawan").select("*").eq("no_staff", p.no_staff).maybeSingle(),
        s.from("foto").select("data").eq("no_staff", p.no_staff).maybeSingle(),
        s.from("keluhan").select("id,nomor,tgl,kat,status,judul,kro,tun,info,selesai").or(`no_staff.eq.${p.no_staff},user_id.eq.${user.id}`).order("created_at", { ascending: false }).order("id", { ascending: false }),
        s.from("aduan").select("*").eq("user_id", user.id).eq("ditangani", false).order("created_at", { ascending: false }),
        s.from("pengaturan").select("v").eq("k", "org").maybeSingle(),
      ]);
      if (a.data) setK(a.data as Karyawan); else setErr("Data anggota belum ada di sistem. Hubungi pengurus.");
      if (b.data) setFoto(b.data.data as string);
      setKel((c.data as Keluhan[]) || []);
      setAdu((d.data as Aduan[]) || []);
      const v = o.data?.v as Partial<Org> | undefined;
      if (v) { setOrgData(v); if (v.pt) setPt(v.pt); }
    })();
  }, [router]);


  const nikSamar = (n?: string | null) => (n && n.length > 8 ? n.slice(0, 4) + " •••• •••• " + n.slice(-4) : n || "-");

  const [unduh, setUnduh] = useState(false);
  const [aktif, setAktif] = useState("kta");
  async function unduhKartu() {
    if (!k || unduh) return;
    setUnduh(true);
    try {
      await unduhKta({
        no: noAnggota(k.no_staff),
        nama: k.nama || "",
        dept: k.dept || "",
        masuk: tglID(k.masuk) || "—",
        status: k.serikat && k.status === "AKTIF" ? "ANGGOTA AKTIF" : k.serikat ? "ANGGOTA" : "BUKAN ANGGOTA",
        pt: pt || "",
        bukti: orgData.bukti || "",
        alamat: orgData.alamat || "",
        kota: orgData.kota || "",
        email: orgData.email || "",
        wa: orgData.wa || "",
        ketua: orgData.ketua || "",
        ttd: orgData.ttd || "",
      }, foto);
    } catch { toast("Gagal mengunduh KTA. Coba lagi."); }
    setUnduh(false);
  }

  // sorot menu bawah sesuai bagian yang sedang dilihat
  useEffect(() => {
    if (!k || typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    const els = ["kta", "keluhan", "profil"].map((i) => document.getElementById(i)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (ents) => { for (const e of ents) if (e.isIntersecting) setAktif(e.target.id); },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [k]);

  const bpjsUrl = downloadDriveUrl(k?.bpjs_tk_url);
  return (
    <>
      <header className="band" style={{ paddingBottom: 96 }}>
        <div className="band-top">
          <img className="logo" src="/logo.png" alt="Lambang FSBI" />
          <div style={{ flex: 1 }}>
            <div className="t2">Anggota{k ? ` · No. Staff ${k.no_staff}` : ""}</div>
            <div className="t1">Halo, {k?.nama?.split(" ")[0] || "anggota"}</div>
          </div>
          <TopNav menu={[{ href: "/", label: "Beranda" }, { href: "/anggota#kta", label: "KTA saya" }, { href: "/anggota#keluhan", label: "Keluhan" }, { href: "/anggota#profil", label: "Profil" }, { href: "/bacaan", label: "Bacaan" }, { href: "/berita", label: "Berita" }, { href: "/tools", label: "Tools" }]} />
          <TombolAkun />
        </div>
      </header>
      <main className="page" style={{ marginTop: -78, maxWidth: 560 }}>
        {err && <div className="err">{err}</div>}
        {k && <TombolNotif noStaff={k.no_staff} />}

        <section id="kta" className="kta" aria-label="Kartu tanda anggota digital" style={{ maxWidth: "none" }}>
          <div className="hd">
            <span className="lg"><img src="/logo.png" alt="" /></span>
            <div><span>SERIKAT BURUH TINGKAT PERUSAHAAN</span><span className="b">FEDERASI SERIKAT BURUH INDEPENDEN</span><span>(SBTP – FSBI) {pt.toUpperCase()}</span><span className="bk">No. Bukti Pencatatan: {orgData.bukti || "005/SP–SB/XII/2019"}</span></div>
          </div>
          <div className="tl">KARTU TANDA ANGGOTA</div>
          <img className="wm" src="/logo.png" alt="" aria-hidden="true" />
          <div className="bd">
            {foto ? <img className="ph" src={foto} alt="Pas foto" /> : <div className="ph" />}
            <dl>
              <dt>No. Anggota</dt><dd>{noAnggota(k?.no_staff)}</dd>
              <dt>Nama</dt><dd>{k?.nama || "—"}</dd>
              <dt>Departemen</dt><dd>{k?.dept || "—"}</dd>
              <dt>Masuk kerja</dt><dd>{tglID(k?.masuk) || "—"}</dd>
              <dt>Status</dt><dd>{k ? (k.serikat && k.status === "AKTIF" ? "ANGGOTA AKTIF" : k.serikat ? "ANGGOTA" : "BUKAN ANGGOTA") : "—"}</dd>
            </dl>
          </div>
          <div className="st" />
        </section>
        {k && (
          <div className="kta-aksi">
            {!foto && <span className="hint">Pas foto belum ada di kartu.</span>}
            <button className="btn s" onClick={() => setPotong(true)}><Ikon n="user" s={16} />{foto ? "Ganti foto KTA" : "Unggah foto KTA"}</button>
            <button className="btn p s" onClick={unduhKartu} disabled={unduh}>{unduh ? <span className="spin" /> : <><Ikon n="down" s={16} />Unduh KTA (HD)</>}</button>
          </div>
        )}
        <PotongKta open={potong} onClose={() => setPotong(false)} onSimpan={simpanFoto} />

        {k && <GrupWA noStaff={k.no_staff} />}

        <section id="keluhan" className="card">
          <div className="row-h"><h2>Keluhan saya</h2><Link href="/keluhan">+ Kirim baru</Link></div>
          {adu.map((a) => (
            <div key={a.id} className="todo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
              <div className="small"><b>{a.data.judul}</b><br /><span className="mut">Terkirim {tglID(lokal(a.created_at))} · menunggu dibaca pengurus</span></div>
              {a.data.kro && <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{a.data.kro}</p>}
            </div>
          ))}
          {kel.map((x) => {
            const i = Math.max(0, STS.indexOf(x.status));
            return (
              <div key={x.id} className="todo" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
                <div className="small"><b>{x.judul}</b><br /><span className="mut">{x.nomor} · dilaporkan {tglID(x.tgl)}</span></div>
                {x.kro && <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{x.kro}</p>}
                {x.tun && <p className="hint" style={{ margin: 0, whiteSpace: "pre-wrap" }}>Harapan: {x.tun}</p>}
                <ol className="steps" aria-label={`Tahap: ${x.status}`}>
                  {["Baru", "Diproses", "Bipartit", "Mediasi", "Selesai"].map((s, j) => (
                    <li key={s} className={(j <= i ? "done" : "") + (j === i ? " now" : "")}><i /><b>{s}</b></li>
                  ))}
                </ol>
                {x.info && <p className="small" style={{ margin: 0 }}><b>Pesan pengurus:</b> {x.info}</p>}
                <ChatKeluhan keluhanId={x.id} peran="anggota" />
              </div>
            );
          })}
          {!adu.length && !kel.length && <p className="hint">Belum ada keluhan.</p>}
        </section>

        {k && (
          <section id="profil" className="card">
            <div className="row-h"><h2>Profil saya</h2><button className="btn s" onClick={() => setLihatNik(!lihatNik)}>{lihatNik ? "Sembunyikan NIK" : "Tampilkan NIK"}</button></div>
            <dl className="dl">
              {([
                ["Nama", k.nama], ["No. Staff", k.no_staff], ["Keanggotaan", k.serikat ? "Anggota FSBI" : "Non anggota"],
                ["Status kerja", k.status], ["Departemen", k.dept], ["Posisi", k.posisi], ["Tanggal masuk", tglID(k.masuk)],
                ["Jenis kelamin", k.jk], ["Status kawin", k.kawin], ["Tanggal lahir", tglID(k.lahir)],
                ["NIK KTP", lihatNik ? k.nik : nikSamar(k.nik)], ["No. KPJ (BPJS TK)", k.kpj], ["File BPJS TK", bpjsUrl], ["Alamat", k.alamat],
                ["No. telp / WA", k.telp], ["No. keluarga", k.hp],
              ] as [string, string | null][]).map(([a, b]) => {
                if (a === "File BPJS TK") return (
                  <div key={a} style={{ display: "contents" }}>
                    <dt>{a}</dt>
                    <dd>{b ? (
                      <a className="btn p s" href={b} target="_blank" rel="noopener noreferrer" aria-label="Download file BPJS TK">
                        <Ikon n="down" s={16} />Download
                      </a>
                    ) : <span className="mut">Belum tersedia</span>}</dd>
                  </div>
                );
                const salin = (a === "NIK KTP" && lihatNik) || a === "No. KPJ (BPJS TK)";
                const nomor = salin ? b?.trim() : "";
                return (
                  <div key={a} style={{ display: "contents" }}>
                    <dt>{a}</dt>
                    <dd className={nomor ? "kv-dd" : undefined}>
                      {b || "-"}
                      {nomor && nomor !== "-" && <TombolSalin teks={nomor} label={a} />}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p className="hint">Data diambil dari data karyawan perusahaan. Ada yang salah? <Link href="/keluhan">Laporkan ke pengurus</Link>.</p>
          </section>
        )}

        <Link href="/bacaan" className="card ink" style={{ flexDirection: "row", alignItems: "center", textDecoration: "none" }}>
          <Ikon n="book" c="#ffd400" />
          <span style={{ flex: 1 }}><b style={{ display: "block" }}>Bacaan & laporan keuangan</b><span className="small" style={{ color: "#d9d2c9" }}>PKB, slip gaji, BPJS, hitung lembur & pesangon</span></span>
          <Ikon n="right" s={18} c="#d9d2c9" />
        </Link>
      </main>
      <nav className="bnav pub" aria-label="Menu anggota">
        <Link href="/"><Ikon n="home" />Beranda</Link>
        <a href="#kta" className={aktif === "kta" ? "on" : ""}><Ikon n="card" />KTA</a>
        <a href="#keluhan" className={aktif === "keluhan" ? "on" : ""}><Ikon n="chat" />Keluhan</a>
        <a href="#profil" className={aktif === "profil" ? "on" : ""}><Ikon n="user" />Profil</a>
        <Link href="/tools"><Ikon n="tools" />Tools</Link>
      </nav>
    </>
  );
}
