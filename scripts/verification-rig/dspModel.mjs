// DSP model transcribed verbatim from utils/LiveMusicHelper.ts (see line refs).
// This is a BENCH model of the code's parameter laws — NOT an acoustic measurement.
// Acoustic verification requires mic/SLM capture in an empty barn (Report App. C).

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// LiveMusicHelper.applyDynamicEvenness (:235-244)
export function compressorParams(amount) {
  const a = clamp(amount, 0, 1);
  return {
    amount: a,
    thresholdDb: -14 - a * 18,
    kneeDb: 24 + a * 16,
    ratio: 2 + a * 4,
    attackSec: 0.015 + (1 - a) * 0.03,
    releaseSec: 0.28 + a * 0.25,
  };
}

// LiveMusicHelper.setEqLow/setEqMid (:269-277): gain = norm*24 - 16
export const eqGainDb = (norm) => norm * 24 - 16;

// LiveMusicHelper.setFilterCutoff (:279-284): EQ "high" drives the SAME master LPF
export const eqHighLpfHz = (norm) => 1800 + (9000 - 1800) * norm * norm;

// LiveMusicHelper.setSubRumbleCut (:246-250) / setTransientSoftener (:252-256)
export const hpfClampHz = (hz) => clamp(hz, 35, 160);
export const lpfClampHz = (hz) => clamp(hz, 1800, 12000);

// Room gains: setter law wet=c*0.55, dry=0.95-c*0.2. Historically the constructor
// init differed (dry 0.85 / wet 0.2025 at c=0.45); Tier-1 aligned init to the setter law,
// so ROOM_INIT_AT_DEFAULT now equals the setter at 0.45 (dry 0.86 / wet 0.2475).
export function roomGainsSetter(room) {
  const c = clamp(room, 0, 1);
  return { wet: c * 0.55, dry: 0.95 - c * 0.2 };
}
export const ROOM_INIT_AT_DEFAULT = { dry: 0.86, wet: 0.45 * 0.55 };

// LiveMusicHelper.buildMusicGenerationConfigPayload (:480-494): API floors BPM at 60.
export const apiBpm = (setpoint) => clamp(Math.round(setpoint), 60, 200);
export const helperBpmClampNote = 'UI clamp 40-96 (PromptDjMidi) vs helper clamp 40-120 vs API 60-200 (drift item)';

// BreathPacer (:152-154): counts are BEATS scaled by 60/bpm.
export function breathCycle(patternBeats, bpm) {
  const beatSec = 60 / Math.max(40, bpm);
  const cycleSec = patternBeats.reduce((s, b) => s + b, 0) * beatSec;
  return { beatSec, cycleSec, breathsPerMin: 60 / cycleSec };
}

// TARGET TRANSDUCER (user decision): phone speaker.
// ASSUMPTION ONLY — a placeholder passband to flag which content a typical phone
// speaker may barely reproduce. VERIFY with measurement mic + SLM in an empty barn
// for the actual device before drawing any audibility conclusion. Do not cite as spec.
export const PHONE_ASSUMED_PASSBAND_HZ = { low: 180, high: 8000, status: 'ASSUMED — TO MEASURE (WP2)' };

// Expected derived values (asserted in run.mjs). From swarm DSP audit, recomputed here.
export function expectedDefaults() {
  const c = compressorParams(0.85);
  return {
    comp085: { thresholdDb: -29.3, kneeDb: 37.6, ratio: 5.4, attackSec: 0.0195, releaseSec: 0.4925 },
    comp0: compressorParams(0),
    comp1: compressorParams(1),
    eqHighAt058Hz: eqHighLpfHz(0.58), // 4222.32...
    apiBpmAtSetpoints: { 40: apiBpm(40), 56: apiBpm(56), 59: apiBpm(59), 60: apiBpm(60), 96: apiBpm(96) },
    breath426At56: breathCycle([4, 2, 6], 56),
    breath505At56: breathCycle([5, 0, 5], 56),
    roomSetterAt045: roomGainsSetter(0.45),
    roomInitAt045: ROOM_INIT_AT_DEFAULT,
    eqGainDbAt: { 0: eqGainDb(0), 0.66: eqGainDb(0.66), 1: eqGainDb(1) },
  };
}
