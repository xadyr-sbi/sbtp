"use client";
import { sb, fileUrl } from "./supabase/client";
import { acak, today } from "./fmt";

export const BATAS_FILE = 4 * 1024 * 1024;

/** Unggah file ke penyimpanan publik 'baca', kembalikan path & link. */
export async function unggahFile(file: File) {
  if (file.size > BATAS_FILE) throw new Error("File maksimal 4 MB. Untuk file lebih besar, simpan di Google Drive lalu tempel link-nya.");
  const path = Date.now().toString(36) + acak(5).toLowerCase() + ((file.name.match(/\.[a-z0-9]{1,8}$/i) || [""])[0].toLowerCase());
  const { error } = await sb().storage.from("baca").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (error) throw error;
  return { path, url: fileUrl(path) };
}

export async function catatBacaan(o: { kategori: "bacaan" | "keuangan"; judul: string; rin?: string; url?: string | null; file?: File; path?: string | null }) {
  const { error } = await sb().from("bacaan").insert({
    kategori: o.kategori, judul: o.judul, rin: o.rin || null, url: o.url || null, tgl: today(),
    file_path: o.path || null, file_name: o.file?.name || null, file_size: o.file?.size || null, file_type: o.file?.type || null,
  });
  if (error) throw error;
}
