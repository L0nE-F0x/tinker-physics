/**
 * Synthesized sound effects via the Web Audio API — no audio files needed,
 * works offline. Everything is wrapped defensively so a missing/blocked audio
 * context can never break the simulation.
 */

let actx = null;
let master = null;
let muted = false;
let ok = true;

function ctx() {
  if (actx || !ok) return actx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = 0.6;
    master.connect(actx.destination);
  } catch {
    ok = false;
  }
  return actx;
}

/** Resume the audio context on the first user gesture (browsers require this). */
export function initAudio() {
  const resume = () => {
    const ac = ctx();
    if (ac && ac.state === 'suspended') ac.resume();
  };
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
}

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  try {
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  } catch {
    /* ignore */
  }
}

function noise(dur, vol, filterFreq = 1000, type = 'lowpass') {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  try {
    const t = ac.currentTime;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur);
  } catch {
    /* ignore */
  }
}

export const Sfx = {
  click: () => tone(660, 0.05, 'square', 0.06),
  place: () => {
    tone(523, 0.06, 'sine', 0.1);
    tone(784, 0.06, 'sine', 0.06, null, 0.02);
  },
  /** intensity 0..1 — scaled thud for collisions. */
  impact: (intensity = 0.5) => {
    const v = Math.min(0.4, 0.05 + intensity * 0.35);
    noise(0.06 + intensity * 0.06, v, 350 + intensity * 2200);
  },
  bounce: (intensity = 0.5) => {
    const f = 260 + intensity * 260;
    tone(f, 0.13, 'sine', Math.min(0.28, 0.08 + intensity * 0.22), f * 1.6);
  },
  ding: () => {
    tone(1318, 0.6, 'sine', 0.32);
    tone(1976, 0.55, 'sine', 0.16, null, 0.01);
  },
  fuse: () => noise(0.04, 0.05, 3500, 'bandpass'),
  whoosh: () => noise(0.28, 0.14, 700),
  launch: () => tone(180, 0.28, 'sawtooth', 0.22, 720),
  boing: () => tone(200, 0.3, 'triangle', 0.22, 600),
  teleport: () => {
    tone(700, 0.18, 'sine', 0.18, 1500);
    tone(1100, 0.18, 'sine', 0.1, 2000, 0.03);
  },
  power: () => tone(420, 0.12, 'square', 0.12, 620),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'sine', 0.24, null, i * 0.11))
};

/** Dispatch by name (used by props via ctx.sfx). */
export function playSfx(name, arg) {
  const fn = Sfx[name];
  if (fn) fn(arg);
}
