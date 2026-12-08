"use client";

import { useCallback, useEffect, useState } from "react";
import { Ikon, toast } from "./ui";
import { sb } from "@/lib/supabase/client";
import { VAPID_PUBLIC, kunciVapidUint8 } from "@/lib/push";

type St = "cek" | "tak" | "mati" | "nyala" | "blokir" | "proses";

export function TombolNotif({ noStaff }: { noStaff?: string | null }) {
  const [st, setSt] = useState<St>("cek");

  const cek = useCallback(async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSt("tak");
      return;
    }
    if (Notification.permission === "denied") { setSt("blokir"); return; }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setSt(sub ? "nyala" : "mati");
    } catch { setSt("mati"); }
  }, []);

  useEffect(() => { void cek(); }, [cek]);

  async function nyalakan() {
    setSt("proses");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const izin = await Notification.requestPermission();
      if (izin !== "granted") { setSt(izin === "denied" ? "blokir" : "mati"); return; }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunciVapidUint8(VAPID_PUBLIC) as BufferSource });
      const j = sub.toJSON();
      const { error } = await sb().from("langganan_push").upsert(
        { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, no_staff: noStaff || null },
        { onConflict: "endpoint" }
      );
      if (error) throw error;
      setSt("nyala");
      toast("Pemberitahuan diaktifkan di HP ini.");
    } catch {
      setSt("mati");
      toast("Gagal mengaktifkan. Pastikan sudah mengizinkan notifikasi.");
    }
  }

  async function matikan() {
    setSt("proses");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await sb().from("langganan_push").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
      }
      setSt("mati");
      toast("Pemberitahuan dimatikan di HP ini.");
    } catch { void cek(); }
  }

  if (st === "tak" || st === "cek") return null;

  return (
    <section className="card notif-ask">
      <span className="ikn"><Ikon n="bell" s={20} /></span>
      <div className="tx">
        <b>Pemberitahuan di HP</b>
        <span className="small mut">
          {st === "nyala" ? "Aktif — balasan keluhan & pengumuman akan muncul di HP ini."
            : st === "blokir" ? "Diblokir. Aktifkan lewat setelan notifikasi browser/HP, lalu buka ulang halaman ini."
            : "Dapatkan balasan keluhan & pengumuman langsung di HP, walau web ditutup."}
        </span>
      </div>
      {st === "mati" && <button className="btn p s" onClick={nyalakan}>Aktifkan</button>}
      {st === "nyala" && <button className="btn s" onClick={matikan}>Matikan</button>}
      {st === "proses" && <button className="btn s" disabled><span className="spin" /></button>}
    </section>
  );
}
