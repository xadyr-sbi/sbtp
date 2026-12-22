import { sb } from "./supabase/client";

export type Kategori = { id:string; kelompok:string; nama:string; aktif:boolean };
export type Kasus = {
  id:string; nomor:string; no_staff:string; nama:string; dept:string; judul:string;
  tgl:string; kategori:string; prioritas:string; status:string;
};
export type Entri = {
  id:number; petugas:string; waktu:string; status:string;
  kronologi:string; tindakan:string; hasil:string;
};
export const STATUS = ["Baru","Dalam pendampingan","Bipartit","Mediasi","PHI","Menunggu tindak lanjut","Selesai","Ditutup"];
export const PRIORITAS = ["Darurat","Tinggi","Sedang","Rendah"];
export const GRUP = ["Baru","Proses","Menunggu","Selesai"];
export function grup(s:string) {
  return s === "Baru" ? 0 : s === "Menunggu tindak lanjut" ? 2 : ["Selesai","Ditutup"].includes(s) ? 3 : 1;
}
export const waktuWib = (s:string) => new Date(s).toLocaleString("id-ID", {
  timeZone:"Asia/Jakarta", dateStyle:"medium", timeStyle:"short",
}) + " WIB";

export async function ambilCI<T>(tabel:"ci_kategori"|"ci_kasus"|"ci_riwayat", kolom:string, staf?:string, kasus?:string) {
  const hasil:T[] = [];
  for (let i=0;;i+=500) {
    let q=sb().from(tabel).select(kolom);
    if (staf) q=q.eq("no_staff",staf);
    if (kasus) q=q.eq("kasus",kasus);
    if (tabel==="ci_kasus") q=q.order("dibuat",{ascending:false});
    if (tabel==="ci_kategori") q=q.order("kelompok").order("nama");
    const {data,error}=await q.order("id").range(i,i+499);
    if (error || !data) throw new Error("Catatan tidak dapat dimuat.");
    hasil.push(...(data as unknown as T[]));
    if (data.length<500) return hasil;
  }
}
