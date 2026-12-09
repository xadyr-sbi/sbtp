// Penanda jualan UMKM yang fotonya sudah pernah diklik oleh pengguna ini (disimpan di perangkat).
const K = "umkm-seen";

export function seenSet(): string[] {
  try { return JSON.parse(localStorage.getItem(K) || "[]"); } catch { return []; }
}

export function tandaiSeen(id: string): boolean {
  try {
    const s = seenSet();
    if (s.includes(id)) return false;
    s.push(id);
    localStorage.setItem(K, JSON.stringify(s.slice(-500)));
    return true;
  } catch { return false; }
}
