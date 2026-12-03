"use client";
import { sb, fileUrl } from "./supabase/client";
import { acak, resizeImage } from "./fmt";

/** Perkecil foto (maks. lebar 1280 px) lalu unggah ke penyimpanan publik. Kembalikan link. */
export async function unggahFoto(file: File, folder = "berita") {
  const dataUrl = await resizeImage(file, 1280, 0, "image/jpeg");
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${folder}/${Date.now().toString(36)}${acak(5).toLowerCase()}.jpg`;
  const { error } = await sb().storage.from("baca").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return fileUrl(path);
}
