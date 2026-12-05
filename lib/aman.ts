import { NextResponse } from "next/server";

/** Tolak permintaan POST yang datang dari situs lain (lapis tambahan anti-CSRF). */
export function asalSah(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return new URL(o).host === host; } catch { return false; }
}
export const tolakAsal = () => NextResponse.json({ error: "Permintaan ditolak." }, { status: 403 });

/** Sidik IP (di-hash, tidak menyimpan IP asli). */
export async function sidikIp(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "?";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sbtp|" + ip));
  return Array.from(new Uint8Array(h).slice(0, 10)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
