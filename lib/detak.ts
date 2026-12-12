// Detak jantung menegangkan (Web Audio) — makin cepat saat waktu menipis.
// Dibuat langsung di perangkat; tak ada file musik.

type Win = Window & { webkitAudioContext?: typeof AudioContext; _ac?: AudioContext; _acm?: GainNode };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext {
  if (!ctx) {
    const w = window as Win;
    const AC = window.AudioContext || w.webkitAudioContext!;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 10;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
  }
  return ctx;
}

/** Buka kunci audio — WAJIB dipanggil dari dalam ketukan/klik pengguna. */
export function unlockAudio(): void {
  try { const c = ac(); if (c.state === "suspended") c.resume(); } catch { /* abaikan */ }
}

function thump(t: number, f0: number, f1: number, d: number, a: number): void {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + 0.06);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(a, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(master!);
  o.start(t); o.stop(t + d + 0.05);
}

const clamp = (p: number) => Math.min(0.999, Math.max(0, p));

/** BPM pada fraksi waktu berjalan p (0 = awal soal, 1 = habis). */
export function bpmAt(p: number): number {
  return 50 + 125 * Math.pow(clamp(p), 1.5);
}

/** Satu detak jantung (lub-dub) pada ketegangan p. */
export function detak(p: number): void {
  if (!ctx) return;
  const now = ctx.currentTime, a = 0.5 + 0.45 * clamp(p);
  thump(now, 88, 45, 0.5, 0.95 * a);
  thump(now + 0.19, 70, 42, 0.45, 0.72 * a);
}

/** Demo mandiri (untuk tombol "Coba suara"): detak mengebut selama `detikTotal`. Mengembalikan fungsi penghenti. */
export function demoDetak(detikTotal = 15): () => void {
  unlockAudio();
  let on = true;
  const mulai = performance.now();
  function loop() {
    if (!on) return;
    const p = clamp((performance.now() - mulai) / (detikTotal * 1000));
    detak(p);
    if (p >= 0.999) { on = false; return; }
    setTimeout(loop, (60 / bpmAt(p)) * 1000);
  }
  loop();
  return () => { on = false; };
}
