"use client";

import { useEffect } from "react";
import { sb } from "@/lib/supabase/client";
import { Ikon, toast } from "./ui";

export function HitungBaca({ id }: { id: string }) {
  useEffect(() => {
    const k = "sbtp-baca-" + id;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch {}
    sb().rpc("tambah_dibaca", { bid: id }).then(() => {});
  }, [id]);
  return null;
}

export function Bagikan({ judul, slug }: { judul: string; slug: string }) {
  const url = () => `${location.origin}/berita/${slug}`;
  return (
    <div className="bagikan">
      <a className="btn wa s" href="#" onClick={(e) => { e.preventDefault(); window.open("https://wa.me/?text=" + encodeURIComponent(`${judul}\n${url()}`), "_blank", "noopener"); }}><Ikon n="wa" s={16} />WhatsApp</a>
      <a className="btn s" href="#" onClick={(e) => { e.preventDefault(); window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url()), "_blank", "noopener"); }}>Facebook</a>
      <button className="btn s" onClick={async () => { try { await navigator.clipboard.writeText(url()); toast("Link berita disalin."); } catch { toast("Browser menolak menyalin."); } }}>Salin link</button>
      <button className="btn s" onClick={() => { const n = navigator as Navigator; if (n.share) n.share({ title: judul, url: url() }).catch(() => {}); else toast("Gunakan tombol WhatsApp atau Salin link."); }}>Lainnya</button>
    </div>
  );
}
