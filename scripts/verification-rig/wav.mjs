// Minimal PCM16 WAV read/write + FFT band analysis (no dependencies, Node >=18).
import { readFileSync, writeFileSync } from 'node:fs';

export function writeWavMono16(path, samples, sampleRate = 48000) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(path, buf);
}

export function readWav(path) {
  const buf = readFileSync(path);
  if (buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error(`Not a WAV: ${path}`);
  let fmt = null; let data = null;
  for (let off = 12; off + 8 <= buf.length;) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === 'data') data = buf.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`Missing fmt/data: ${path}`);
  const frameBytes = (fmt.bits / 8) * fmt.channels;
  const frames = Math.floor(data.length / frameBytes);
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    // mix to mono by averaging channels
    let s = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      const o = i * frameBytes + ch * 2;
      s += data.readInt16LE(o) / 32768;
    }
    samples[i] = s / fmt.channels;
  }
  return { samples, sampleRate: fmt.sampleRate, channels: fmt.channels };
}

// Iterative radix-2 FFT (power-of-two length), returns magnitude^2 per bin (0..N/2).
export function fftPower(x) {
  const n = x.length;
  const re = new Float64Array(n); const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[i];
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cwr = 1, cwi = 0;
      for (let j = 0; j < len / 2; j++) {
        const ur = re[i + j], ui = im[i + j];
        const vr = re[i + j + len / 2] * cwr - im[i + j + len / 2] * cwi;
        const vi = re[i + j + len / 2] * cwi + im[i + j + len / 2] * cwr;
        re[i + j] = ur + vr; im[i + j] = ui + vi;
        re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
        const nwr = cwr * wr - cwi * wi; cwi = cwr * wi + cwi * wr; cwr = nwr;
      }
    }
  }
  const p = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i];
  return p;
}

export const BANDS = [
  { id: '<70 Hz (sub/rumble)', lo: 0, hi: 70 },
  { id: '70-300 Hz (low body)', lo: 70, hi: 300 },
  { id: '300-3400 Hz (formant/mid)', lo: 300, hi: 3400 },
  { id: '3.4-8 kHz (presence)', lo: 3400, hi: 8000 },
  { id: '>8 kHz (HF)', lo: 8000, hi: 24000 },
];

export function analyzeSamples(samples, sampleRate) {
  const n = samples.length;
  let peak = 0, sumSq = 0;
  for (let i = 0; i < n; i++) { const a = Math.abs(samples[i]); if (a > peak) peak = a; sumSq += samples[i] * samples[i]; }
  const rms = Math.sqrt(sumSq / Math.max(1, n));
  const toDb = (v) => (v <= 0 ? -Infinity : 20 * Math.log10(v));
  // Band energies via averaged 8192-pt FFT windows (Hann), skipping half-overlap edges.
  const N = 8192;
  const acc = new Float64Array(N / 2);
  let windows = 0;
  for (let start = 0; start + N <= n; start += N / 2) {
    const seg = new Float64Array(N);
    for (let i = 0; i < N; i++) seg[i] = samples[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
    const p = fftPower(seg);
    for (let i = 0; i < p.length; i++) acc[i] += p[i];
    windows++;
  }
  const binHz = sampleRate / N;
  // Chroma (pitch-class) histogram from per-window spectral peaks (50-2000 Hz).
  // Coarse verification aid only — NOT a tempo/scale proof for ambient generative audio.
  const CHROMA_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const chroma = new Float64Array(12);
  {
    let start2 = 0;
    for (let start = 0; start + N <= n; start += N / 2) {
      const seg = new Float64Array(N);
      for (let i = 0; i < N; i++) seg[i] = samples[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
      const p = fftPower(seg);
      let best = -1; let bestPow = 0;
      const iLo = Math.max(1, Math.floor(50 / binHz)), iHi = Math.min(p.length - 1, Math.ceil(2000 / binHz));
      for (let i = iLo; i < iHi; i++) if (p[i] > bestPow) { bestPow = p[i]; best = i; }
      if (best > 0 && bestPow > 0) {
        const freq = best * binHz;
        const midi = Math.round(69 + 12 * Math.log2(freq / 440));
        chroma[((midi % 12) + 12) % 12] += bestPow;
      }
      start2 = start;
    }
    void start2;
  }
  const chromaTotal = chroma.reduce((a, b) => a + b, 0);
  const chromaSharePct = {};
  CHROMA_NAMES.forEach((nm, i) => { chromaSharePct[nm] = chromaTotal > 0 ? +(100 * chroma[i] / chromaTotal).toFixed(1) : 0; });
  const dominantPitchClass = chromaTotal > 0 ? CHROMA_NAMES[chroma.indexOf(Math.max(...chroma))] : null;
  const bandEnergy = {};
  let total = 0;
  for (const b of BANDS) {
    let e = 0;
    const i0 = Math.max(1, Math.floor(b.lo / binHz)), i1 = Math.min(acc.length - 1, Math.ceil(b.hi / binHz));
    for (let i = i0; i < i1; i++) e += acc[i];
    bandEnergy[b.id] = e; total += e;
  }
  const bandSharePct = {};
  for (const b of BANDS) bandSharePct[b.id] = total > 0 ? +(100 * (bandEnergy[b.id] / total)).toFixed(2) : 0;
  // Transient proxy: 5 ms RMS windows; count (a) >12 dB jumps vs previous window,
  // and (b) silence->onset windows (prev ~0 and current RMS > -26 dBFS).
  const win = Math.round(sampleRate * 0.005);
  let jumps = 0; let prev = 0;
  for (let start = 0; start + win <= n; start += win) {
    let s = 0; for (let i = start; i < start + win; i++) s += samples[i] * samples[i];
    const r = Math.sqrt(s / win);
    if (prev <= 1e-6) { if (r > 0.05) jumps++; }
    else if (r > 0 && 20 * Math.log10(r / prev) > 12) jumps++;
    prev = r;
  }
  // Rise-time metric: envelope (1 ms RMS windows); per onset, time from 10% to 90%
  // of the following local peak envelope. Averaged over onsets; null if none.
  const ew = Math.max(1, Math.round(sampleRate * 0.001));
  const env = [];
  for (let start = 0; start + ew <= n; start += ew) {
    let s = 0; for (let i = start; i < start + ew; i++) s += samples[i] * samples[i];
    env.push(Math.sqrt(s / ew));
  }
  const rises = [];
  let armed = false; // becomes true after envelope has been near silence
  for (let i = 0; i < env.length; i++) {
    if (env[i] < 0.02 * peak) armed = true;
    if (armed && env[i] >= 0.1 * peak) {
      armed = false;
      // local peak envelope within next 120 ms (covers slow rises)
      let pk = env[i]; let pkIdx = i;
      for (let j = i; j < Math.min(env.length, i + 120); j++) if (env[j] > pk) { pk = env[j]; pkIdx = j; }
      let idx90 = -1;
      for (let j = i; j < pkIdx + 1; j++) if (env[j] >= 0.9 * pk) { idx90 = j; break; }
      if (idx90 >= 0) rises.push(idx90 - i + 1); // 1 ms units, approx (10% crossing within window i)
    }
  }
  const meanRise10to90Ms = rises.length ? +(rises.reduce((a, b) => a + b, 0) / rises.length).toFixed(2) : null;

  return {
    meanRise10to90Ms,
    durationSec: +(n / sampleRate).toFixed(3),
    sampleRate,
    peakDbfs: peak > 0 ? +toDb(peak).toFixed(2) : null,
    rmsDbfs: rms > 0 ? +toDb(rms).toFixed(2) : null,
    crestDb: rms > 0 && peak > 0 ? +(toDb(peak) - toDb(rms)).toFixed(2) : null,
    bandSharePct,
    chromaSharePct,
    dominantPitchClass,
    transientJumpCount_gt12dB_per5ms: jumps,
    fftWindows: windows,
  };
}
