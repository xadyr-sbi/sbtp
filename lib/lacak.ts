/**
 * Pencatat login + lokasi (sisi browser).
 * Dipanggil sekali setelah anggota berhasil masuk. Minta izin lokasi;
 * diizinkan -> kirim koordinat + akurasi, ditolak/gagal -> login tetap dicatat
 * tanpa koordinat. Fire-and-forget, tidak pernah menghambat alur masuk.
 */
export function catatLogin() {
  if (typeof window === "undefined") return;

  const kirim = (lok: { lat?: number; lng?: number; akurasi?: number }) => {
    try {
      fetch("/api/lacak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lok, perangkat: navigator.userAgent }),
        keepalive: true, // tetap terkirim walau halaman langsung berpindah
      }).catch(() => {});
    } catch {
      /* diabaikan */
    }
  };

  if (!navigator.geolocation) { kirim({}); return; }

  let selesai = false;
  const sekali = (fn: () => void) => { if (!selesai) { selesai = true; fn(); } };

  navigator.geolocation.getCurrentPosition(
    (pos) => sekali(() => kirim({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      akurasi: Math.round(pos.coords.accuracy),
    })),
    () => sekali(() => kirim({})), // ditolak / tidak tersedia
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );

  // Jaring pengaman bila callback tak kunjung datang
  setTimeout(() => sekali(() => kirim({})), 13000);
}
