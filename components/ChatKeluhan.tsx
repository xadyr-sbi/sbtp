"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import type { ChatKeluhan as Pesan } from "@/lib/types";

function waktu(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Percakapan dua arah pada satu keluhan. peran = sisi yang sedang membuka. */
export function ChatKeluhan({ keluhanId, peran }: { keluhanId: string; peran: "pengurus" | "anggota" }) {
  const [list, setList] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [kirim, setKirim] = useState(false);
  const [muat, setMuat] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data } = await sb()
      .from("keluhan_chat")
      .select("id,dari,teks,created_at")
      .eq("keluhan_id", keluhanId)
      .order("created_at");
    setList((data as Pesan[]) || []);
    setMuat(false);
  }, [keluhanId]);

  useEffect(() => { load(); }, [load]);

  async function send() {
    const t = teks.trim();
    if (!t || kirim) return;
    setKirim(true);
    setErr("");
    const { error } = await sb().from("keluhan_chat").insert({ keluhan_id: keluhanId, dari: peran, teks: t });
    setKirim(false);
    if (error) { setErr("Gagal mengirim. Coba lagi."); return; }
    setTeks("");
    load();
  }

  return (
    <div className="chat">
      <div className="chat-body">
        {muat ? (
          <p className="hint" style={{ margin: 6 }}>Memuat percakapan…</p>
        ) : list.length === 0 ? (
          <p className="hint" style={{ margin: 6 }}>
            {peran === "pengurus" ? "Belum ada percakapan. Tulis balasan untuk pelapor di bawah." : "Belum ada balasan. Anda bisa menulis pesan untuk pengurus di bawah."}
          </p>
        ) : (
          list.map((m) => (
            <div key={m.id} className={"bub " + (m.dari === peran ? "me" : "them")}>
              <span className="who">{m.dari === "pengurus" ? "Pengurus" : "Pelapor"}</span>
              <span className="tx">{m.teks}</span>
              <span className="tm">{waktu(m.created_at)}</span>
            </div>
          ))
        )}
      </div>
      {err && <div className="err">{err}</div>}
      <div className="chat-in">
        <textarea
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          placeholder={peran === "pengurus" ? "Tulis balasan untuk pelapor…" : "Tulis pesan untuk pengurus…"}
          rows={2}
          maxLength={2000}
        />
        <button type="button" className="btn p" onClick={send} disabled={kirim || !teks.trim()}>
          {kirim ? <span className="spin" /> : "Kirim"}
        </button>
      </div>
    </div>
  );
}
