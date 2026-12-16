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

// ===== musik latar: mars perjuangan (orisinal) =====
let playing = false;
let timer: ReturnType<typeof setInterval> | null = null;
let nextT = 0, step = 0;
const bpm = 112, sd = 60 / bpm / 2; // not kedelapan
const A2 = 110, F2 = 87.31, C3 = 130.81, G2 = 98.0;
const A4 = 440, B4 = 493.88, C5 = 523.25, D5 = 587.33, E4 = 329.63, F4 = 349.23, G4 = 392.0, D4 = 293.66;
const mel = [E4, E4, A4, A4, C5, B4, A4, 0, F4, F4, A4, A4, C5, 0, A4, 0, E4, E4, G4, G4, C5, B4, G4, 0, D4, D4, G4, B4, D5, 0, 0, 0];
const roots = [A2, F2, C3, G2];

function nada(freq: number, time: number, dur: number, type: OscillatorType, vol: number) {
  const ac = ctx(); const o = ac.createOscillator(); const g = ac.createGain();
  o.type = type; o.frequency.value = freq; o.connect(g); g.connect(out());
  g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(vol, time + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.start(time); o.stop(time + dur + 0.02);
}
function kick(t: number) {
  const ac = ctx(); const o = ac.createOscillator(); const g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  o.connect(g); g.connect(out());
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.start(t); o.stop(t + 0.18);
}
function snare(t: number) {
  const ac = ctx(); const s = ac.createBufferSource(); s.buffer = noise(0.14);
  const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1400;
  const g = ac.createGain(); s.connect(hp); hp.connect(g); g.connect(out());
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  s.start(t); s.stop(t + 0.15);
}
function sched() {
  const ac = ctx();
  while (nextT < ac.currentTime + 0.14) {
    const s = step % 32;
    const m = mel[s];
    if (m) nada(m, nextT, sd * 0.92, "square", 0.17);
    const bar = Math.floor(s / 8);
    if (s % 4 === 0) { nada(roots[bar], nextT, sd * 1.8, "triangle", 0.22); kick(nextT); }
    if (s % 4 === 2) snare(nextT);
    nextT += sd; step++;
  }
}
export function mulaiMusik() {
  const ac = ctx();
  if (ac.state === "suspended") ac.resume();
  if (playing) return;
  playing = true; step = 0; nextT = ac.currentTime + 0.06;
  timer = setInterval(sched, 25);
}
export function stopMusik() {
  playing = false;
  if (timer) clearInterval(timer);
  timer = null;
}
