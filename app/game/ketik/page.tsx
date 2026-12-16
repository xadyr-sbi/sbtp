"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Band, NavPublik } from "@/components/Publik";
import { sb } from "@/lib/supabase/client";

const TEKS = [
  "Buruh yang bersatu tidak akan pernah bisa dikalahkan. Dengan keberanian, kejujuran, dan kerja cerdas, kita perjuangkan hak bersama.",
  "Serikat pekerja adalah rumah bagi kaum buruh. Di sinilah suara kecil menjadi kuat, dan perjuangan satu menjadi perjuangan semua.",
  "Mengetik cepat bukan soal terburu-buru, melainkan ketenangan jari dan ketepatan. Latih setiap hari, maka kemampuanmu akan tumbuh.",
  "Hak yang tidak diperjuangkan hanyalah harapan kosong. Mari bergerak bersama, karena keadilan tidak pernah datang dengan sendirinya.",
  "Pekerja yang cerdas selalu belajar hal baru. Teknologi hanyalah alat, dan kemampuan kita yang menentukannya menjadi manfaat nyata.",
];

type Papan = { nama: string; kpm: number; akurasi: number };

export default function KetikPage() {
  const router = useRouter();
  const [teks, setTeks] = useState("");
  const [ketik, setKetik] = useState("");
  const [jalan, setJalan] = useState(false);
  const [hasil, setHasil] = useState<{ kpm: number; akurasi: number; detik: number } | null>(null);
  const [papan, setPapan] = useState<Papan[]>([]);
  const [rekor, setRekor] = useState<{ kpm: number; akurasi: number } | null>(null);
  const [siap, setSiap] = useState(false);
  const mulaiRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const acak = useCallback(() => TEKS[Math.floor(Math.random() * TEKS.length)], []);

  const muatPapan = useCallback(async () => {
    const { data } = await sb().from("ketik_skor").select("nama,kpm,akurasi").order("kpm", { ascending: false }).limit(20);
    setPapan((data as Papan[]) || []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await sb().auth.getUser();
      if (!user) { router.replace("/masuk?ke=/game/ketik"); return; }
      setTeks(acak());
      const { data: r } = await sb().from("ketik_skor").select("kpm,akurasi").eq("user_id", user.id).maybeSingle();
      if (r) setRekor(r as { kpm: number; akurasi: number });
      await muatPapan();
      setSiap(true);
    })();
  }, [router, acak, muatPapan]);

  const selesai = useCallback(async (v: string) => {
    const detik = Math.max(0.5, (Date.now() - (mulaiRef.current || Date.now())) / 1000);
    let benar = 0;
    for (let i = 0; i < teks.length; i++) if (v[i] === teks[i]) benar++;
    const akurasi = Math.round((benar / teks.length) * 100);
    const kpm = Math.min(500, Math.max(0, Math.round((benar / 5) / (detik / 60))));
    setHasil({ kpm, akurasi, detik: Math.round(detik) });
    const { error } = await sb().rpc("ketik_simpan", { p_kpm: kpm, p_akurasi: akurasi });
    if (!error) {
      if (!rekor || kpm > rekor.kpm) setRekor({ kpm, akurasi });
      muatPapan();
    }
  }, [teks, rekor, muatPapan]);

  function onKetik(e: React.ChangeEvent<HTMLTextAreaElement>) {
    if (hasil) return;
    let v = e.target.value;
    if (!mulaiRef.current && v.length > 0) { mulaiRef.current = Date.now(); setJalan(true); }
    if (v.length >= teks.length) { v = v.slice(0, teks.length); setKetik(v); selesai(v); return; }
    setKetik(v);
  }

  function ulangi() {
    mulaiRef.current = null;
    setJalan(false); setHasil(null); setKetik(""); setTeks(acak());
    setTimeout(() => inputRef.current?.focus(), 60);
  }

  const spans = teks.split("").map((c, i) => {
    let cls = "kc";
    if (i < ketik.length) cls += ketik[i] === c ? " ok" : " sl";
    else if (i === ketik.length) cls += " cur";
    return <span key={i} className={cls}>{c}</span>;
  });

  return (
    <>
      <Band>
        <div className="hero"><h1>Tes Ketik</h1><p>Kecepatan &amp; ketepatan mengetik · 10 jari</p></div>
      </Band>
      <main className="page" style={{ maxWidth: 560 }}>
        {!siap ? (
          <p className="kempty">Memuat…</p>
        ) : (
          <>
            <div className="ketikteks">{spans}</div>
            <textarea
              ref={inputRef} className="ketikinput" value={ketik} onChange={onKetik} onPaste={(e) => e.preventDefault()}
              disabled={!!hasil} autoFocus rows={3} placeholder="Mulai mengetik di sini…"
              autoCorrect="off" autoCapitalize="off" autoComplete="off" spellCheck={false}
            />
            {hasil ? (
              <div className="ketikhasil">
                <div className="kh-angka"><b>{hasil.kpm}</b><span>KPM</span></div>
                <div className="kh-angka"><b>{hasil.akurasi}%</b><span>Akurasi</span></div>
                <div className="kh-angka"><b>{hasil.detik}s</b><span>Waktu</span></div>
              </div>
            ) : (
              <p className="kempty" style={{ textAlign: "center" }}>
                {jalan ? "Terus ketik sampai kalimat selesai…" : "Waktu mulai dihitung saat ketikan pertama."}
              </p>
            )}
            <div className="ketikaksi">
              {hasil && <button className="btn full" onClick={ulangi}>Coba lagi</button>}
              <Link href="/game" className="btn full">‹ Permainan lain</Link>
            </div>
            {rekor && (
              <p className="kempty" style={{ textAlign: "center", marginTop: 4 }}>
                Rekormu: <b style={{ color: "var(--ink)" }}>{rekor.kpm} KPM</b> · {rekor.akurasi}% akurasi
              </p>
            )}
            <div className="papan">
              <h2>🏆 Papan Peringkat</h2>
              {papan.length === 0 ? (
                <p className="kempty">Belum ada skor. Jadilah yang pertama!</p>
              ) : (
                papan.map((p, i) => (
                  <div className="prow" key={i}>
                    <span className="prank">{i + 1}</span>
                    <span className="pnama">{p.nama}</span>
                    <span className="pkpm"><b>{p.kpm}</b> KPM · {p.akurasi}%</span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </main>
      <NavPublik />
    </>
  );
}
