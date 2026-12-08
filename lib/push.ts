// Konfigurasi notifikasi web (web push).
// Kunci PUBLIK aman berada di kode (memang dibagikan ke browser).
// Kunci PRIVAT & rahasia webhook hanya di env Vercel (VAPID_PRIVATE_KEY, PUSH_RAHASIA).
export const VAPID_PUBLIC = "BNjb-lGLFziXbvgPgE4u9jXlyo8seuqg5tbeboIMwxygFJSmliIxBGXVGMSB6fuKhKD3nW4x5ab7Cpa9o_gNccY";
export const VAPID_SUBJECT = "mailto:sbtp.fsbi@gmail.com";

/** Ubah kunci VAPID (base64url) menjadi Uint8Array untuk applicationServerKey. */
export function kunciVapidUint8(base64: string): Uint8Array {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
