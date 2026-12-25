"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "./ui";
import { sb } from "@/lib/supabase/client";
import { VAPID_PUBLIC, kunciVapidUint8 } from "@/lib/push";

type St = "cek" | "mati" | "nyala" | "blokir" | "proses" | "belum";
// Hanya selama dokumen ini terbuka. Navigasi internal tidak memunculkan ajakan lagi.
let ditunda = false;

export function TombolNotif({
  noStaff,
  panel,
}: {
  noStaff?: string | null;
  panel: boolean;
}) {
  const [st, setSt] = useState<St>("cek");
  const [bantu, setBantu] = useState(false);
  const [tunda, setTunda] = useState(ditunda);
  const sibuk = useRef(false);
  const versi = useRef(0);

  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return;
    async function cek() {
      if (sibuk.current) return;
      const v = ++versi.current;
      if (Notification.permission !== "granted") {
        setSt(Notification.permission === "denied" ? "blokir" : "belum");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (versi.current === v) setSt(sub ? "nyala" : "mati");
      } catch {
        if (versi.current === v) setSt("mati");
      }
    }
    void cek();
    window.addEventListener("focus", cek);
    window.addEventListener("pageshow", cek);
    return () => {
      versi.current++;
      window.removeEventListener("focus", cek);
      window.removeEventListener("pageshow", cek);
    };
  }, [panel]);

  function nanti() {
    ditunda = true;
    setTunda(true);
    setBantu(false);
  }

  async function ubah() {
    if (sibuk.current) return;
    sibuk.current = true;
    versi.current++;
    setSt("proses");
    try {
      if (st === "nyala") {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          const { error } = await sb()
            .from("langganan_push")
            .delete()
            .eq("endpoint", sub.endpoint);
          if (error || !(await sub.unsubscribe())) throw new Error();
        }
        setSt("mati");
        toast("Notifikasi dimatikan di perangkat ini.");
        return;
      }
      const izin =
        Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;
      if (izin !== "granted") {
        nanti();
        setSt(izin === "denied" ? "blokir" : "belum");
        if (izin === "denied")
          toast(
            "Izin diblokir. Buka ikon lonceng untuk melihat cara mengaktifkannya.",
          );
        return;
      }
      nanti();
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const lama = await reg.pushManager.getSubscription();
      const sub =
        lama ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: kunciVapidUint8(VAPID_PUBLIC) as BufferSource,
        }));
      const j = sub.toJSON();
      const { error } = await sb()
        .from("langganan_push")
        .upsert(
          {
            endpoint: sub.endpoint,
            p256dh: j.keys?.p256dh,
            auth: j.keys?.auth,
            no_staff: noStaff || null,
          },
          { onConflict: "endpoint" },
        );
      if (error) {
        if (!lama) await sub.unsubscribe();
        throw error;
      }
      setSt("nyala");
      toast("Notifikasi aktif di perangkat ini.");
    } catch {
      setSt(
        st === "nyala"
          ? "nyala"
          : Notification.permission === "granted"
            ? "mati"
            : "belum",
      );
      toast("Notifikasi belum berhasil diubah. Coba lagi lewat ikon lonceng.");
    } finally {
      sibuk.current = false;
    }
  }

  if (st === "cek") return null;
  const blokir = st === "blokir";
  if (!panel && (tunda || !(blokir || st === "belum"))) return null;
  const isi = (
    <section
      aria-label="Notifikasi perangkat"
      className={panel ? undefined : "card"}
      style={
        panel
          ? {
              padding: "10px 14px",
              borderBottom: "1px solid var(--line)",
              flexShrink: 0,
            }
          : {
              position: "fixed",
              bottom: "calc(84px + env(safe-area-inset-bottom))",
              left: "50%",
              transform: "translateX(-50%)",
              width: "min(400px, calc(100% - 24px))",
              zIndex: 50,
              maxHeight: "65dvh",
              overflowY: "auto",
              boxShadow: "0 8px 32px #0003",
              color: "var(--ink)",
            }
      }
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <strong style={{ fontSize: 15 }}>
          {panel
            ? "Notifikasi perangkat"
            : blokir
              ? "Notifikasi diblokir"
              : "Aktifkan notifikasi?"}
        </strong>
        {!panel && (
          <button type="button" className="btn s" onClick={nanti}>
            Nanti
          </button>
        )}
        {panel && !blokir && (
          <button
            type="button"
            className="btn s"
            disabled={st === "proses"}
            onClick={ubah}
          >
            {st === "nyala"
              ? "Matikan"
              : st === "proses"
                ? "Memproses…"
                : "Aktifkan"}
          </button>
        )}
      </div>
      {(!panel || blokir) && (
        <p className="small mut" style={{ margin: "4px 0", lineHeight: 1.45 }}>
          {blokir
            ? "Izinkan notifikasi di setelan browser untuk menerima pengumuman."
            : "Terima pengumuman dan balasan keluhan meski situs sedang ditutup."}
        </p>
      )}
      {blokir ? (
        <>
          <button
            type="button"
            className="btn s"
            aria-expanded={bantu}
            onClick={() => setBantu(!bantu)}
          >
            {bantu ? "Tutup panduan" : "Cara mengaktifkan"}
          </button>
          {bantu && (
            <div
              className="notif-bantu"
              style={{ marginTop: 8, lineHeight: 1.5 }}
            >
              {/iPad|iPhone|iPod/.test(navigator.userAgent)
                ? "Buka Setelan → Pemberitahuan → SBTP-FSBI dan izinkan pemberitahuan. Buka situs dari ikon di Layar Utama."
                : "Buka setelan situs di dekat alamat browser. Pilih Notifikasi → Izinkan."}{" "}
              Kembali ke situs, ketuk lonceng lalu pilih Aktifkan.
            </div>
          )}
        </>
      ) : (
        !panel && (
          <button type="button" className="btn p s" onClick={ubah}>
            Aktifkan
          </button>
        )
      )}
    </section>
  );
  return panel ? isi : createPortal(isi, document.body);
}
