// Audio game dibangkitkan langsung (Web Audio) — tanpa file.
let AC: AudioContext | null = null;
let master: GainNode | null = null;

function ctx(): AudioContext {
  if (!AC) AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return AC;
}
function out(): GainNode {
  const ac = ctx();
  if (!master) { master = ac.createGain(); master.gain.value = 0.85; master.connect(ac.destination); }
  return master;
}
function noise(dur: number, brown = false): AudioBuffer {
  const ac = ctx();
  const n = Math.floor(ac.sampleRate * dur);
  const b = ac.createBuffer(1, n, ac.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; } else d[i] = w;
  }
  return b;
}

export function unlockAudio() {
  const ac = ctx();
  if (ac.state === "suspended") ac.resume();
}

// ===== suara petir =====
export function petir() {
  const ac = ctx(); const t = ac.currentTime;
  // retakan tajam (noise high-pass)
  const s = ac.createBufferSource(); s.buffer = noise(0.4);
  const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 800;
  const g = ac.createGain(); s.connect(hp); hp.connect(g); g.connect(out());
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.008); g.gain.exponentialRampToValueAtTime(0.02, t + 0.22);
  s.start(t); s.stop(t + 0.4);
  // gemuruh (brown noise low-pass turun)
  const r = ac.createBufferSource(); r.buffer = noise(2.6, true);
  const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(380, t); lp.frequency.exponentialRampToValueAtTime(80, t + 2.0);
  const rg = ac.createGain(); r.connect(lp); lp.connect(rg); rg.connect(out());
  rg.gain.setValueAtTime(0.0001, t + 0.02); rg.gain.linearRampToValueAtTime(0.9, t + 0.14); rg.gain.exponentialRampToValueAtTime(0.01, t + 2.4);
  r.start(t + 0.02); r.stop(t + 2.6);
  // dentuman sub
  const o = ac.createOscillator(); o.type = "sine"; const og = ac.createGain();
  o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.5);
  o.connect(og); og.connect(out());
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.8, t + 0.05); og.gain.exponentialRampToValueAtTime(0.01, t + 1.7);
  o.start(t); o.stop(t + 1.8);
}

// ===== musik latar (loop ringan) =====
let playing = false;
let timer: ReturnType<typeof setInterval> | null = null;
let nextT = 0, step = 0;
const sd = 60 / 124 / 2; // not kedelapan @124bpm
const C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880.0;
const mel = [E5, G5, A5, G5, E5, D5, C5, D5, E5, E5, 0, D5, C5, 0, G5, 0];
const bassN = [130.81, 110.0, 87.31, 98.0]; // C3 A2 F2 G2

function note(freq: number, time: number, dur: number, type: OscillatorType, vol: number) {
  const ac = ctx(); const o = ac.createOscillator(); const g = ac.createGain();
  o.type = type; o.frequency.value = freq; o.connect(g); g.connect(out());
  g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(vol, time + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.start(time); o.stop(time + dur + 0.02);
}
function sched() {
  const ac = ctx();
  while (nextT < ac.currentTime + 0.12) {
    const m = mel[step % 16];
    if (m) note(m, nextT, sd * 0.9, "triangle", 0.2);
    if (step % 4 === 0) note(bassN[(Math.floor(step / 4)) % 4], nextT, sd * 3.6, "triangle", 0.15);
    nextT += sd; step++;
  }
}
export function mulaiMusik() {
  const ac = ctx();
  if (ac.state === "suspended") ac.resume();
  if (playing) return;
  playing = true; step = 0; nextT = ac.currentTime + 0.05;
  timer = setInterval(sched, 25);
}
export function stopMusik() {
  playing = false;
  if (timer) clearInterval(timer);
  timer = null;
}
