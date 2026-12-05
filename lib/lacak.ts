/**
 * Pencatat login + lokasi (sisi browser).
 * - catatLogin(): dipanggil setelah berhasil masuk (selalu dicatat).
 * - catatKunjungan(sumber): dipanggil saat membuka alat Tools; sekali saja
 *   per sesi browser per alat. Yang sudah login diabaikan di server (sudah
 *   tercatat saat masuk); yang belum login dicatat sebagai "Tanpa login".
 * Minta izin lokasi; ditolak/gagal pun tetap terkirim tanpa koordinat.
 * Fire-and-forget, tidak pernah menghambat halaman.
 */
function kirimLokasi(sumber: string) {
  if (typeof window === "undefined") return;

  const kirim = (lok: { lat?: number; lng?: number; akurasi?: number }) => {
    try {
      fetch("/api/lacak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lok, sumber, perangkat: navigator.userAgent }),
        keepalive: true,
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
    () => sekali(() => kirim({})),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );

  setTimeout(() => sekali(() => kirim({})), 13000);
}

/** Setelah anggota berhasil masuk. */
export function catatLogin() {
  kirimLokasi("login");
}

/** Saat membuka alat Tools (mis. "lembur", "pesangon"). Sekali per sesi per alat. */
export function catatKunjungan(sumber: string) {
  if (typeof window === "undefined") return;
  try {
    const k = "lacak:" + sumber;
    if (sessionStorage.getItem(k)) return; // sudah dicatat sesi ini
    sessionStorage.setItem(k, "1");
  } catch {
    /* kalau sessionStorage mati, tetap lanjut */
  }
  kirimLokasi(sumber);
}
