/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tier-1 safety & parameter single-source-of-truth (see docs/MODIFICATION_PLAN_Studio_Frozen.md).
 * Pure functions only (no DOM/Web Audio) so the bench rig can verify the laws.
 * NOTE: a digital ceiling (dBFS) is NOT an SPL safety level at a horse's ear.
 * SPL governance requires the WP2 calibration measurements (mic + SLM, empty barn).
 */

export interface ParamSpec {
  defaultValue: number;
  helperMin: number;
  helperMax: number;
  uiMin: number;
  uiMax: number;
}

export const AUDIO_PARAMS = {
  bpm: { defaultValue: 56, helperMin: 40, helperMax: 120, uiMin: 40, uiMax: 96, apiMin: 60, apiMax: 200 },
  guidance: { defaultValue: 5.2, helperMin: 0, helperMax: 6, uiMin: 1, uiMax: 6 },
  density: { defaultValue: 0.36, helperMin: 0, helperMax: 1, uiMin: 0, uiMax: 1, spaceMin: 0.18, spaceMax: 0.63 },
  brightness: { defaultValue: 0.34, helperMin: 0, helperMax: 1, uiMin: 0, uiMax: 1, spaceMin: 0.18, spaceMax: 0.6 },
  temperature: { defaultValue: 0.35, helperMin: 0, helperMax: 3, uiMin: 0.1, uiMax: 1.0 },
  subRumbleCutHz: { defaultValue: 70, helperMin: 35, helperMax: 160, uiMin: 35, uiMax: 150 },
  transientSoftenerHz: { defaultValue: 5000, helperMin: 1800, helperMax: 12000, uiMin: 2000, uiMax: 9000 },
  dynamicEvenness: { defaultValue: 0.85, helperMin: 0, helperMax: 1, uiMin: 0, uiMax: 1 },
  roomResonance: { defaultValue: 0.45, helperMin: 0, helperMax: 1, uiMin: 0, uiMax: 1 },
};

export const clampNum = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** DynamicsCompressor laws (formerly LiveMusicHelper.applyDynamicEvenness). */
export function compressorParams(amount: number): {
  thresholdDb: number; kneeDb: number; ratio: number; attackSec: number; releaseSec: number;
} {
  const a = clampNum(amount, 0, 1);
  return {
    thresholdDb: -14 - a * 18,
    kneeDb: 24 + a * 16,
    ratio: 2 + a * 4,
    attackSec: 0.015 + (1 - a) * 0.03,
    releaseSec: 0.28 + a * 0.25,
  };
}

/** EQ band gain law (formerly setEqLow/setEqMid). */
export const eqGainDb = (norm: number): number => norm * 24 - 16;

/** EQ "high" control law — drives the SAME master LPF node as Transient Soft. */
export const eqHighLpfHz = (norm: number): number => 1800 + (9000 - 1800) * norm * norm;

/** Inverse laws for boot-state sync (UI defaults == helper defaults). */
export const eqNormForGainDb = (db: number): number => clampNum((db + 16) / 24, 0, 1);
export const eqHighNormForHz = (hz: number): number => Math.sqrt(clampNum((hz - 1800) / 7200, 0, 1));

/** EQ UI defaults that reproduce helper boot state (EQ 0 dB, LPF = AUDIO_PARAMS default). */
export const EQ_UI_DEFAULTS = {
  low: eqNormForGainDb(0),
  mid: eqNormForGainDb(0),
  high: eqHighNormForHz(AUDIO_PARAMS.transientSoftenerHz.defaultValue),
};

/** Room wet/dry setter law (single source; constructor init must use the same law). */
export function roomGainsSetter(room: number): { wet: number; dry: number } {
  const c = clampNum(room, AUDIO_PARAMS.roomResonance.helperMin, AUDIO_PARAMS.roomResonance.helperMax);
  return { wet: c * 0.55, dry: 0.95 - c * 0.2 };
}

/** Lyria API BPM floor: setpoints <60 are sent as 60 (half-time pulse by prompt). */
export const apiBpm = (setpoint: number): number =>
  clampNum(Math.round(setpoint), AUDIO_PARAMS.bpm.apiMin, AUDIO_PARAMS.bpm.apiMax);

// ---------------------------------------------------------------------------
// Lookahead limiting over decoded buffers (applied per chunk before scheduling).
// Digital ceiling only — NOT an SPL-at-ear guarantee.
// ---------------------------------------------------------------------------

export interface LimiterOptions {
  ceilingDbFs?: number; // default -1 dBFS
  lookaheadMs?: number; // default 10 ms
  releaseMs?: number; // default 120 ms (upward gain recovery)
  sampleRate: number;
}

export interface LimiterState {
  prevGain: number; // gain at end of previous chunk (release carry-over)
}

export interface LimiterStats {
  peakInDbFs: number;
  peakOutDbFs: number;
  maxGainReductionDb: number; // negative or 0
  limitedSamples: number;
}

function slidingWindowMax(absPeak: Float32Array, lookahead: number): Float32Array {
  const n = absPeak.length;
  const out = new Float32Array(n);
  // Deque of indices with decreasing values; window for i is [i, i+lookahead].
  const deque: number[] = [];
  let head = 0;
  const push = (idx: number) => {
    while (deque.length > head && absPeak[deque[deque.length - 1]] <= absPeak[idx]) deque.pop();
    deque.push(idx);
  };
  for (let j = 0; j < Math.min(n, lookahead + 1); j++) push(j);
  for (let i = 0; i < n; i++) {
    out[i] = absPeak[deque[head]];
    // slide: drop i, add i+lookahead+1
    if (deque[head] === i) head++;
    const add = i + lookahead + 1;
    if (add < n) push(add);
    if (head > 1024) { deque.splice(0, head); head = 0; }
  }
  return out;
}

/**
 * Applies lookahead gain reduction in place to all channels (same gain per sample).
 * Gain may fall instantly (lookahead sees the peak coming) and recovers upward
 * with `releaseMs` exponential smoothing — a slew limit on recovery.
 */
export function applyLookaheadLimiter(
  channels: Float32Array[],
  opts: LimiterOptions,
  state: LimiterState,
): LimiterStats {
  const ceilingDbFs = opts.ceilingDbFs ?? -1;
  const ceiling = Math.pow(10, ceilingDbFs / 20);
  const lookahead = Math.max(0, Math.round((opts.lookaheadMs ?? 10) * opts.sampleRate / 1000));
  const releaseMs = opts.releaseMs ?? 120;
  const releaseCoeff = 1 - Math.exp(-1 / Math.max(1, opts.sampleRate * releaseMs / 1000));
  const n = channels[0]?.length ?? 0;
  if (n === 0) return { peakInDbFs: -Infinity, peakOutDbFs: -Infinity, maxGainReductionDb: 0, limitedSamples: 0 };

  const absPeak = new Float32Array(n);
  let peakIn = 0;
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (const ch of channels) { const a = Math.abs(ch[i]); if (a > p) p = a; }
    absPeak[i] = p;
    if (p > peakIn) peakIn = p;
  }
  const ahead = slidingWindowMax(absPeak, lookahead);

  let gain = clampNum(state.prevGain, ceiling, 1);
  let peakOut = 0;
  let maxGr = 1;
  let limited = 0;
  for (let i = 0; i < n; i++) {
    const desired = ahead[i] > ceiling ? ceiling / ahead[i] : 1;
    if (desired < gain) gain = desired; // instant attack (lookahead)
    else gain = gain + (desired - gain) * releaseCoeff; // slew-limited recovery
    if (gain < maxGr) maxGr = gain;
    if (gain < 0.999) limited++;
    for (const ch of channels) {
      ch[i] *= gain;
      const a = Math.abs(ch[i]);
      if (a > peakOut) peakOut = a;
    }
  }
  state.prevGain = gain;
  const toDb = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  return {
    peakInDbFs: toDb(peakIn),
    peakOutDbFs: toDb(peakOut),
    maxGainReductionDb: maxGr < 1 ? +(20 * Math.log10(maxGr)).toFixed(2) : 0,
    limitedSamples: limited,
  };
}

/** Raised-cosine edge fades (click reduction at chunk boundaries / underrun resumption). */
export function applyEdgeFades(channels: Float32Array[], fadeSamples: number, fadeIn = true, fadeOut = true): void {
  const n = channels[0]?.length ?? 0;
  const f = Math.min(Math.max(0, Math.round(fadeSamples)), Math.floor(n / 2));
  if (f <= 0) return;
  for (const ch of channels) {
    if (fadeIn) for (let i = 0; i < f; i++) ch[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / f);
    if (fadeOut) for (let i = 0; i < f; i++) ch[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / f);
  }
}

// ---------------------------------------------------------------------------
// Calibration reference (WP2). Records a measured SPL for a known digital tone;
// applies NO offset unless a target SPL has been set by a competent person.
// ---------------------------------------------------------------------------

export const CALIBRATION_STORAGE_KEY = 'abyssal_calibration_v1';
export const CALIBRATION_TONE = { freqHz: 1000, dbFs: -12, durationSec: 3 } as const;

export interface CalibrationRecord {
  deviceLabel: string;
  measuredSplAt1m: number; // dB SPL as read on the meter (weighting recorded by operator)
  distanceM: number;
  toneDbFs: number;
  recordedAtIso: string;
}

export function calibrationGainDbForTarget(measuredSplAt1m: number, targetSplAt1m: number): number {
  return clampNum(targetSplAt1m - measuredSplAt1m, -24, 12);
}

export function floatPeakRms(samples: Float32Array): { peakDbFs: number; rmsDbFs: number } {
  let peak = 0; let sum = 0;
  for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]); if (a > peak) peak = a; sum += samples[i] * samples[i]; }
  const rms = samples.length ? Math.sqrt(sum / samples.length) : 0;
  const toDb = (v: number) => (v > 0 ? +(20 * Math.log10(v)).toFixed(2) : -Infinity);
  return { peakDbFs: toDb(peak), rmsDbFs: toDb(rms) };
}
