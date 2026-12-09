export type Blok =
  | { t: "p"; v: string }
  | { t: "h"; v: string }
  | { t: "q"; v: string }
  | { t: "img"; src: string; ket?: string };

export type Berita = {
  id: string; slug: string; judul: string; kategori: string; ringkas: string | null;
  foto: string | null; foto_ket: string | null; isi: Blok[]; penulis: string | null;
  utama: boolean; terbit: boolean; terbit_at: string | null; dibaca: number; created_at: string; updated_at: string;
};

export const KAT_BERITA = ["Kegiatan", "Pengumuman"];
// Kategori lama yang dihapus — disembunyikan dari chip filter (postingan lama tetap tampil di "Semua").
export const KAT_DIHAPUS = ["Advokasi", "Upah"];

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "berita";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "Kamis, 03 Des 2026 19:30 WIB" (zona Jakarta) */
export function waktuLengkap(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 7 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${HARI[d.getUTCDay()]}, ${p(d.getUTCDate())} ${BLN[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} WIB`;
}

/** "5 menit lalu", "2 jam lalu", "3 hari lalu", lalu tanggal */
export function waktuRelatif(iso?: string | null, kini = Date.now()) {
  if (!iso) return "";
  const s = Math.max(0, (kini - new Date(iso).getTime()) / 1000);
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hari lalu`;
  return waktuLengkap(iso).replace(/^\w+, /, "").replace(/ \d\d:\d\d WIB$/, "");
}

export const ringkasDari = (b: Pick<Berita, "ringkas" | "isi">) =>
  b.ringkas || (b.isi.find((x) => x.t === "p") as { v: string } | undefined)?.v.replace(/\*\*/g, "").slice(0, 180) || "";

export const menitBaca = (isi: Blok[]) => Math.max(1, Math.round(isi.reduce((n, b) => n + ("v" in b ? b.v.split(/\s+/).length : 0), 0) / 200));
