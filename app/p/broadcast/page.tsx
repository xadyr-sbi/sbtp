"use client";

import { useState } from "react";
import { PBand } from "@/components/ShellPengurus";
import BroadcastGrup from "@/components/BroadcastGrup";
import BroadcastAnggota from "@/components/BroadcastAnggota";

export default function HalBroadcast() {
  const [tab, setTab] = useState<"grup" | "anggota">("grup");
  return (
    <>
      <PBand judul="Broadcast WA" sub="Kirim pengumuman ke anggota">
        <div className="tabs2" role="tablist" style={{ marginTop: 0 }}>
          <button role="tab" aria-selected={tab === "grup"} className={tab === "grup" ? "on" : ""} onClick={() => setTab("grup")}>Ke grup</button>
          <button role="tab" aria-selected={tab === "anggota"} className={tab === "anggota" ? "on" : ""} onClick={() => setTab("anggota")}>Ke anggota</button>
        </div>
      </PBand>
      <main className="page fade" key={tab}>
        {tab === "grup" ? <BroadcastGrup /> : <BroadcastAnggota />}
      </main>
    </>
  );
}
