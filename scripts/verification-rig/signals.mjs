// Deterministic bench test signals (48 kHz mono). Seeded PRNG — reproducible rig runs.
// These signals characterize the ANALYSIS chain and (later) a playback chain.
// They do NOT by themselves verify the live app DSP (that needs in-app taps / mic capture).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SR = 48000;
const dur = (s) => Math.round(s * SR);
function normalizePeak(x, peakDbfs) {
  let p = 0; for (const v of x) p = Math.max(p, Math.abs(v));
  const g = p > 0 ? Math.pow(10, peakDbfs / 20) / p : 1;
  return x.map((v) => v * g);
}
function sine(freq, secs, peakDbfs = -12) {
  const x = new Float32Array(dur(secs));
  for (let i = 0; i < x.length; i++) x[i] = Math.sin((2 * Math.PI * freq * i) / SR);
  return normalizePeak(x, peakDbfs);
}
function chirp(secs = 4, f0 = 20, f1 = 16000, peakDbfs = -12) {
  const x = new Float32Array(dur(secs));
  let phase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const f = f0 * Math.pow(f1 / f0, t / secs);
    phase += (2 * Math.PI * f) / SR;
    x[i] = Math.sin(phase);
  }
  return normalizePeak(x, peakDbfs);
}
function pinkishNoise(secs = 2, peakDbfs = -6) {
  const rnd = mulberry32(0xab1255); // fixed seed — deterministic rig runs
  const x = new Float32Array(dur(secs));
  let prev = 0;
  for (let i = 0; i < x.length; i++) { prev = prev * 0.985 + (rnd() * 2 - 1) * 0.35; x[i] = prev; }
  return normalizePeak(x, peakDbfs);
}
function gatedBursts(riseMs, secs = 2, freq = 1000, peakDbfs = -6) {
  const x = new Float32Array(dur(secs));
  const burst = Math.round(SR * 0.1), gap = burst;
  const rise = Math.max(1, Math.round((SR * riseMs) / 1000));
  for (let start = 0; start + burst <= x.length; start += burst + gap) {
    for (let i = 0; i < burst; i++) {
      const env = i < rise ? 0.5 - 0.5 * Math.cos((Math.PI * i) / rise) : 1;
      x[start + i] = env * Math.sin((2 * Math.PI * freq * i) / SR);
    }
  }
  return normalizePeak(x, peakDbfs);
}
function formantSurrogate(secs = 2, peakDbfs = -12) {
  const x = new Float32Array(dur(secs));
  const f0 = 200;
  const harmonics = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15].map((h) => {
    const f = f0 * h;
    const formantBoost = 1 + 2.2 * Math.exp(-Math.pow((f - 600) / 300, 2)) + 1.8 * Math.exp(-Math.pow((f - 1800) / 500, 2)) + 1.2 * Math.exp(-Math.pow((f - 2800) / 600, 2));
    return { h, w: formantBoost / h };
  });
  for (let i = 0; i < x.length; i++) {
    let s = 0; for (const { h, w } of harmonics) s += w * Math.sin((2 * Math.PI * f0 * h * i) / SR);
    x[i] = s;
  }
  return normalizePeak(x, peakDbfs);
}
function levelStep() {
  const x = new Float32Array(dur(2));
  const a1 = Math.pow(10, -40 / 20), a2 = Math.pow(10, -6 / 20);
  for (let i = 0; i < x.length; i++) x[i] = (i < SR ? a1 : a2) * Math.sin((2 * Math.PI * 440 * i) / SR);
  return x;
}

export function buildSignals() {
  return {
    sine_30hz: sine(30, 2),
    sine_50hz: sine(50, 2),
    sine_1000hz: sine(1000, 2),
    sine_6000hz: sine(6000, 2),
    chirp_20_16k: chirp(),
    pinkish_noise: pinkishNoise(),
    bursts_rise1ms: gatedBursts(1),
    bursts_rise5ms: gatedBursts(5),
    bursts_rise20ms: gatedBursts(20),
    bursts_rise50ms: gatedBursts(50),
    formant_surrogate: formantSurrogate(),
    level_step_m40_to_m6: levelStep(),
  };
}
export const SAMPLE_RATE = SR;
