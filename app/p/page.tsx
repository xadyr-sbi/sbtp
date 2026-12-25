"use client";
import { KolomCari } from "@/components/KolomCari";
import { StatistikCI } from "@/components/CatatanInternal";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAkun } from "@/components/Akun";
import { PBand } from "@/components/ShellPengurus";
import { Ikon } from "@/components/ui";
import { KerangkaAngka } from "@/components/Loading";
import { BannerDb } from "@/components/PembaruanDb";
import { useRingkasan, KartuAngka, KartuDept, judulRingkasan } from "@/components/RingkasanPublik";
import { sb } from "@/lib/supabase/client";
import { ambilPengaturan, semua, useOrg } from "@/lib/data";
import { saldoKini, type Kas } from "@/lib/kas";
import { BLNF, rp, pct } from "@/lib/fmt";
import type { Iuran, Keluhan } from "@/lib/types";

export default function BerandaPengurus() {
  const router = useRouter();
  const { org } = useOrg();
  const akun = useAkun();
  const nama = akun?.peran === "pengurus" ? akun.nama.trim() : "";
  const { d } = useRingkasan();
  const [adu, setAdu] = useState(0);
  const [kel, setKel] = useState<Keluhan[]>([]);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [iurBulanIni, setIurBulanIni] = useState(true);
  const [harus, setHarus] = useState(0);
  const [semuaDept, setSemuaDept] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      const s = sb();
      const [a, k, kas, iur, h] = await Promise.all([
        s.from("aduan").select("id", { count: "exact", head: true }).eq("ditangani", false),
        s.from("keluhan").select("id,nomor,tgl,judul,status,dept,nama").neq("status", "Selesai").order("created_at", { ascending: false }).order("id", { ascending: false }),
        ambilPengaturan<Kas>("kas", {}),
        semua<Iuran>("iuran"),
        s.from("karyawan").select("iuran").eq("serikat", true).eq("status", "AKTIF").range(0, 4999),
      ]);
      setAdu(a.count || 0);
      setKel((k.data as Keluhan[]) || []);
      setSaldo(saldoKini(kas, iur));
      const n = new Date();
      setIurBulanIni(!!iur.find((r) => r.tahun === n.getFullYear() && r.bulan === n.getMonth() && r.terima != null));
      setHarus(((h.data as { iuran: number }[]) || []).reduce((p, x) => p + (x.iuran || 0), 0));
    })();
  }, []);

  const lama = kel.filter((k) => (Date.now() - new Date(k.tgl).getTime()) / 864e5 > 14);
  const rendah = d ? d.per_dept.filter((x) => x.jml >= 20 && x.ang / x.jml < 0.6).slice(0, 3) : [];
  const bulan = BLNF[new Date().getMonth()];

  return (
    <>
      <PBand judul={`Halo, ${nama || "Pengurus"}`} sub="Pengurus SBTP-FSBI">
        <form className="search" onSubmit={(e) => { e.preventDefault(); router.push("/p/karyawan?q=" + encodeURIComponent(q)); }}>
          <KolomCari label="Cari karyawan" submit><input enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, no. staff, NIK, KPJ…" aria-label="Cari karyawan" /></KolomCari>
        </form>
      </PBand>
      <main className="page">
        <StatistikCI />
        <section className="card">
          <h2>Perlu ditindaklanjuti</h2>
          <BannerDb />
          {adu > 0 && <Link href="/p/keluhan" className="todo r"><span className="dot" style={{ background: "var(--red)" }} /><span className="tx small" style={{ flex: 1 }}><b>{adu} keluhan baru dari formulir</b><br /><span className="mut">Periksa pembaruan database 034 di Pengaturan</span></span><Ikon n="right" s={18} /></Link>}
          {kel.slice(0, 3).map((k) => (
            <Link key={k.id} href={`/p/keluhan?buka=${k.id}`} className="todo"><span className="dot" style={{ background: "var(--yel)" }} /><span className="tx small" style={{ flex: 1 }}><b>{k.nomor?.split("/")[0]} · {k.judul}</b><br /><span className="mut">{k.dept} · {k.status}</span></span><Ikon n="right" s={18} /></Link>
          ))}
          {kel.length > 3 && <Link href="/p/keluhan" className="small">+ {kel.length - 3} keluhan terbuka lainnya</Link>}
          {lama.length > 0 && <div className="todo"><span className="dot" /><span className="tx small"><b>{lama.length} keluhan terbuka lebih dari 14 hari</b></span></div>}
          {!iurBulanIni && <Link href="/p/iuran" className="todo"><span className="dot" style={{ background: "var(--yel)" }} /><span className="tx small" style={{ flex: 1 }}><b>Setoran iuran {bulan} belum dicatat</b></span><Ikon n="right" s={18} /></Link>}
          {rendah.length > 0 && <div className="todo"><span className="dot" /><span className="tx small"><b>Kepadatan di bawah 60%:</b> {rendah.map((x) => `${x.dept} (${pct(x.ang, x.jml)}%)`).join(", ")}</span></div>}
          {d && !d.total && <Link href="/p/karyawan" className="todo r"><span className="dot" style={{ background: "var(--red)" }} /><span className="tx small"><b>Unggah file Excel karyawan</b> untuk memulai</span></Link>}
          {!org.sekr && <Link href="/p/pengaturan" className="todo"><span className="dot" /><span className="tx small">Lengkapi nama sekretaris di Pengaturan</span></Link>}
        </section>

        <section aria-label="Aksi cepat" className="actions">
          <Link href="/p/catatan" className="act p"><Ikon n="doc" />Catatan internal</Link>
          <Link href="/p/kta" className="act"><Ikon n="card" />Cetak KTA</Link>
          <Link href="/p/surat" className="act"><Ikon n="doc" />Buat surat</Link>
          <Link href="/p/broadcast" className="act"><Ikon n="wa" c="#17803d" />Broadcast WA</Link>
          <Link href="/p/iuran" className="act"><Ikon n="wallet" />Buku iuran</Link>
          <Link href="/p/bacaan" className="act"><Ikon n="book" />Bacaan</Link>
        </section>

        <section className="card ink" style={{ gap: 4 }}>
          <div className="small" style={{ color: "#d9d2c9" }}>Saldo kas serikat</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "#ffd400" }}>{saldo == null ? "Belum diatur" : rp(saldo)}</div>
          <div className="small" style={{ color: "#d9d2c9" }}>Seharusnya diterima per bulan: {rp(harus)}{d ? ` dari ${d.ang.toLocaleString("id-ID")} anggota aktif` : ""}</div>
        </section>

        {!d && <KerangkaAngka />}
        {d && (
          <>
            <h2 style={{ marginTop: 6 }}>{judulRingkasan(d)}</h2>
            <KartuAngka d={d} />
            <KartuDept d={d} semua={semuaDept} onSemua={() => setSemuaDept(!semuaDept)} />
          </>
        )}
      </main>
    </>
  );
}
