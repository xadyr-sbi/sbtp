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

/** Memperkecil & mengompres foto di HP (kembalikan Blob JPEG), untuk diunggah ke bucket lain. */
export async function kompresFoto(file: File, maks = 1000, mutu = 0.72): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    let w = img.width, h = img.height;
    if (w > maks || h > maks) {
      const r = Math.min(maks / w, maks / h);
      w = Math.round(w * r);
      h = Math.round(h * r);
    }
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    if (!x) return file;
    x.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((res) => c.toBlob((b) => res(b || file), "image/jpeg", mutu));
  } catch {
    return file;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
