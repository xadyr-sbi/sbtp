"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sb } from "@/lib/supabase/client";

export default function PantauSesi() {
  const path = usePathname();
  useEffect(() => {
    if (path === "/masuk" || path === "/p" || path.startsWith("/p/")) return;
    const s = sb();
    let tutup = false;
    let berjalan = false;
    async function periksa() {
      if (berjalan || tutup || document.hidden || !navigator.onLine) return;
      berjalan = true;
      try {
        const { data: { session } } = await s.auth.getSession();
        if (!session || tutup) return;
        const { data, error } = await s.rpc("akun_aktif");
        // Hanya keputusan eksplisit dari database yang mengakhiri sesi.
        if (tutup || error || data !== false) return;
        const identitas = await s.auth.getUser();
        if (identitas.error || identitas.data.user?.id !== session.user.id) return;
        const kini = await s.auth.getSession();
        if (tutup || kini.data.session?.access_token !== session.access_token) return;
        const { error: gagal } = await s.auth.signOut({ scope: "global" });
        if (!gagal) window.location.replace("/masuk");
      } catch {
        // Coba lagi ketika koneksi pulih atau pada pemeriksaan berikutnya.
      } finally { berjalan = false; }
    }
    function kembali() { void periksa(); }
    if (path !== "/anggota") kembali();
    const listener = path === "/anggota" ? s.auth.onAuthStateChange(ev => {
      if (ev === "SIGNED_OUT" && !tutup) window.location.replace("/masuk");
    }) : null;
    const timer = window.setInterval(kembali, 5 * 60 * 1000);
    window.addEventListener("online", kembali);
    window.addEventListener("pageshow", kembali);
    document.addEventListener("visibilitychange", kembali);
    return () => {
      tutup = true;
      listener?.data.subscription.unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("online", kembali);
      window.removeEventListener("pageshow", kembali);
      document.removeEventListener("visibilitychange", kembali);
    };
  }, [path]);
  return null;
}
