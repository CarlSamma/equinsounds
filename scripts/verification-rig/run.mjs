// Abyssal Motion bench verification rig — headless, no animals, no audio hardware.
//   npm run verify:rig
//   node scripts/verification-rig/run.mjs [external.wav ...]   (analyze extra WAVs, e.g. a frozen preset)
//
// What it verifies TODAY:
//  1. DSP parameter laws in dspModel.mjs match the derived values from the code audit.
//  2. Test-signal generation + WAV analysis (peak/RMS/crest/bands/transient proxy) are sane.
//  3. NO assertive therapeutic claim strings remain in shipped source (Tier 0 audit).
//  4. Phone-speaker ASSUMED passband flags content that a typical phone may barely reproduce.
// What it cannot verify without hardware/in-app taps (Tier 1 + WP2): actual SPL at ear,
//  live Lyria output content, compressor overshoot in the real chain, RT60. See report.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildSignals, SAMPLE_RATE } from './signals.mjs';
import { writeWavMono16, readWav, analyzeSamples, BANDS } from './wav.mjs';
import { compressorParams, eqHighLpfHz, eqGainDb, apiBpm, breathCycle, roomGainsSetter, ROOM_INIT_AT_DEFAULT, PHONE_ASSUMED_PASSBAND_HZ } from './dspModel.mjs';

// Tier-1: test the ACTUAL Safety.ts implementation (requires --experimental-strip-types, in npm script).
const Safety = await import('../../utils/Safety.ts');
const Frozen = await import('../../utils/Frozen.ts');
const StudyLog = await import('../../utils/StudyLog.ts');
import { createHash } from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const outDir = path.join(here, 'out');
mkdirSync(outDir, { recursive: true });

const failures = [];
const approx = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
function check(name, cond, detail = '') {
  if (!cond) failures.push(`${name} ${detail}`.trim());
  return cond;
}

// ---------- 1. DSP model assertions ----------
const c85 = compressorParams(0.85);
check('comp@0.85 threshold', approx(c85.thresholdDb, -29.3, 1e-9), `got ${c85.thresholdDb}`);
check('comp@0.85 knee', approx(c85.kneeDb, 37.6, 1e-9), `got ${c85.kneeDb}`);
check('comp@0.85 ratio', approx(c85.ratio, 5.4, 1e-9), `got ${c85.ratio}`);
check('comp@0.85 attack', approx(c85.attackSec, 0.0195, 1e-12), `got ${c85.attackSec}`);
check('comp@0.85 release', approx(c85.releaseSec, 0.4925, 1e-12), `got ${c85.releaseSec}`);
check('comp@1 ratio is 6:1 (comment in code says 5:1)', approx(compressorParams(1).ratio, 6));
check('eqHigh@0.58 -> 4222.08 Hz (not 5000 knob default)', approx(eqHighLpfHz(0.58), 4222.08, 0.01), `got ${eqHighLpfHz(0.58)}`);
check('eqGain@0', approx(eqGainDb(0), -16));
check('eqGain@1', approx(eqGainDb(1), 8));
check('apiBpm floors 56->60', apiBpm(56) === 60 && apiBpm(40) === 60 && apiBpm(96) === 96);
const b426 = breathCycle([4, 2, 6], 56);
check('breath 4-2-6@56 cycle ~12.857s', approx(b426.cycleSec, 12.857142857, 1e-6), `got ${b426.cycleSec}`);
// ---------- 1b. Tier-1 Safety.ts sync + limiter behavior (actual implementation) ----------
check('Safety.compressorParams@0.85 matches dspModel', approx(Safety.compressorParams(0.85).thresholdDb, c85.thresholdDb, 1e-9) && approx(Safety.compressorParams(0.85).attackSec, c85.attackSec, 1e-12));
check('Safety.eqHighLpfHz@0.58 matches dspModel', approx(Safety.eqHighLpfHz(0.58), eqHighLpfHz(0.58), 1e-9));
check('Safety.apiBpm matches dspModel', Safety.apiBpm(56) === apiBpm(56) && Safety.apiBpm(40) === apiBpm(40));
check('Safety.AUDIO_PARAMS defaults match dspModel expectations',
  Safety.AUDIO_PARAMS.bpm.defaultValue === 56 && Safety.AUDIO_PARAMS.subRumbleCutHz.defaultValue === 70 &&
  Safety.AUDIO_PARAMS.transientSoftenerHz.defaultValue === 5000 && approx(Safety.AUDIO_PARAMS.dynamicEvenness.defaultValue, 0.85));
{
  const ceiling = Math.pow(10, -1 / 20); // -1 dBFS
  // Constant over-ceiling signal -> peak bounded at ceiling (within float tolerance)
  const ch1 = [new Float32Array(4800).fill(0.9)];
  const st1 = { prevGain: 1 };
  const s1 = Safety.applyLookaheadLimiter(ch1, { sampleRate: 48000, ceilingDbFs: -1, lookaheadMs: 10 }, st1);
  let pk1 = 0; for (const v of ch1[0]) pk1 = Math.max(pk1, Math.abs(v));
  check('limiter bounds 0.9 constant to -1 dBFS ceiling', pk1 <= ceiling + 1e-6, `peak=${pk1} ceiling=${ceiling}`);
  check('limiter reports gain reduction', s1.maxGainReductionDb < 0 && s1.limitedSamples > 0);
  // Step from silence to loud: lookahead must engage BEFORE the step arrives
  const ch2 = [new Float32Array(4800)];
  for (let i = 1000; i < ch2[0].length; i++) ch2[0][i] = 0.9;
  const st2 = { prevGain: 1 };
  const s2 = Safety.applyLookaheadLimiter(ch2, { sampleRate: 48000, ceilingDbFs: -1, lookaheadMs: 10 }, st2);
  let pk2 = 0; for (const v of ch2[0]) pk2 = Math.max(pk2, Math.abs(v));
  check('limiter lookahead bounds step peak at ceiling', pk2 <= ceiling + 1e-6, `peak=${pk2}`);
  check('limiter first loud sample already reduced (lookahead, not reactive)', Math.abs(ch2[0][1000]) <= ceiling + 1e-6, `firstLoud=${ch2[0][1000]}`);
  // Silence unchanged
  const ch3 = [new Float32Array(480)];
  Safety.applyLookaheadLimiter(ch3, { sampleRate: 48000 }, { prevGain: 1 });
  check('limiter leaves silence silent', ch3[0].every((v) => v === 0));
  // Edge fades bring ends to ~0
  const ch4 = [new Float32Array(4800).fill(0.5)];
  Safety.applyEdgeFades(ch4, 480, true, true);
  check('edge fades zero the ends', Math.abs(ch4[0][0]) < 1e-9 && Math.abs(ch4[0][4799]) < 1e-9 && Math.abs(ch4[0][2400] - 0.5) < 1e-9);
  // Calibration gain clamp
  check('calibrationGainDbForTarget clamps +-', Safety.calibrationGainDbForTarget(90, 60) === -24 && Safety.calibrationGainDbForTarget(40, 90) === 12 && approx(Safety.calibrationGainDbForTarget(80, 75), -5));
}

const roomSet = roomGainsSetter(0.45);
check('room init@0.45 now equals setter law (Tier-1 boot fix; was 0.2025/0.85 vs 0.2475/0.86)',
  approx(roomSet.wet, 0.2475) && approx(roomSet.dry, 0.86) && approx(ROOM_INIT_AT_DEFAULT.wet, roomSet.wet) && approx(ROOM_INIT_AT_DEFAULT.dry, roomSet.dry));
check('Safety.roomGainsSetter matches dspModel + EQ inverse laws round-trip',
  approx(Safety.roomGainsSetter(0.45).wet, roomSet.wet) &&
  approx(Safety.eqHighLpfHz(Safety.EQ_UI_DEFAULTS.high), 5000, 1) &&
  approx(Safety.eqGainDb(Safety.EQ_UI_DEFAULTS.low), 0, 0.01));

// ---------- 2. Signals + analysis ----------
const signals = buildSignals();
const analyses = {};
for (const [name, samples] of Object.entries(signals)) {
  const p = path.join(outDir, `${name}.wav`);
  writeWavMono16(p, samples, SAMPLE_RATE);
  const back = readWav(p);
  const a = analyzeSamples(back.samples, back.sampleRate);
  // Phone-assumed-passband risk: energy share below assumed low edge or above assumed high edge.
  const belowLow = a.bandSharePct['<70 Hz (sub/rumble)'] + a.bandSharePct['70-300 Hz (low body)'] * 0.5;
  a.phoneAssumed = {
    passband: PHONE_ASSUMED_PASSBAND_HZ,
    note: 'ASSUMED passband — measure actual phone with mic/SLM (WP2) before concluding audibility',
    approxPctEnergyAtOrBelowAssumedLowEdge: +belowLow.toFixed(2),
    pctEnergyAbove8k: a.bandSharePct['>8 kHz (HF)'],
  };
  analyses[name] = a;
}
// Sanity assertions on the analysis chain itself
check('sine_1000 peak ~-12 dBFS', approx(analyses.sine_1000hz.peakDbfs, -12, 0.2), `got ${analyses.sine_1000hz.peakDbfs}`);
check('sine_50 energy mostly <70Hz band', analyses.sine_50hz.bandSharePct['<70 Hz (sub/rumble)'] > 80, `got ${analyses.sine_50hz.bandSharePct['<70 Hz (sub/rumble)']}%`);
check('sine_30 energy mostly <70Hz band', analyses.sine_30hz.bandSharePct['<70 Hz (sub/rumble)'] > 80);
check('rise-time ordering 1ms < 5ms < 20ms < 50ms (mean 10-90% envelope rise)',
  analyses.bursts_rise1ms.meanRise10to90Ms < analyses.bursts_rise5ms.meanRise10to90Ms &&
  analyses.bursts_rise5ms.meanRise10to90Ms < analyses.bursts_rise20ms.meanRise10to90Ms &&
  analyses.bursts_rise20ms.meanRise10to90Ms < analyses.bursts_rise50ms.meanRise10to90Ms,
  `1ms=${analyses.bursts_rise1ms.meanRise10to90Ms} 5ms=${analyses.bursts_rise5ms.meanRise10to90Ms} 20ms=${analyses.bursts_rise20ms.meanRise10to90Ms} 50ms=${analyses.bursts_rise50ms.meanRise10to90Ms}`);
check('formant surrogate energy concentrated 300-3400', analyses.formant_surrogate.bandSharePct['300-3400 Hz (formant/mid)'] > 50,
  `got ${analyses.formant_surrogate.bandSharePct['300-3400 Hz (formant/mid)']}%`);
check('chroma: 1000 Hz sine dominant pitch class is B (~988 Hz B5)', analyses.sine_1000hz.dominantPitchClass === 'B',
  `got ${analyses.sine_1000hz.dominantPitchClass} ${JSON.stringify(analyses.sine_1000hz.chromaSharePct)}`);

// ---------- 2b. Tier-2 Frozen encoder + manifest (actual utils/Frozen.ts) ----------
{
  const sr = 48000;
  const mk = (freq, amp) => { const x = new Float32Array(sr); for (let i = 0; i < sr; i++) x[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr); return x; };
  const stereo = [mk(440, 0.25), mk(660, 0.125)];
  const wavBytes = Frozen.encodeWavPcm16(stereo, sr);
  const p = path.join(outDir, 'frozen_encoder_test.wav');
  writeFileSync(p, wavBytes);
  const back = readWav(p);
  check('Frozen WAV round-trip: stereo 48k preserved', back.channels === 2 && back.sampleRate === 48000 && back.samples.length === sr,
    `ch=${back.channels} sr=${back.sampleRate} n=${back.samples.length}`);
  let pk = 0; for (const v of back.samples) pk = Math.max(pk, Math.abs(v));
  check('Frozen WAV round-trip: mono-mix peak in expected range ((.25+.125)/2 max, quantised)', pk > 0.15 && pk <= 0.1875 + 0.002, `peak=${pk}`);
  const hash = await Frozen.sha256Hex(wavBytes);
  const nodeHash = createHash('sha256').update(wavBytes).digest('hex');
  check('Frozen sha256Hex matches node:crypto', hash === nodeHash);
  const manifest = Frozen.buildManifest({
    version: '1.0.0', capturedAtIso: new Date().toISOString(), channels: stereo, sampleRate: sr,
    sha256Hex: hash, settings: { bpmSetpoint: 56, test: true },
  });
  check('Frozen manifest fields + tempo/scale unmeasured disclosures present',
    manifest.kind === 'abyssal-motion-frozen-capture' && manifest.sha256Hex === hash &&
    manifest.tempoDisclosure.includes('UNMEASURED') && manifest.scaleDisclosure.includes('UNMEASURED') &&
    Math.abs(manifest.durationSec - 1) < 0.01);
}

// External WAVs (frozen presets etc.)
const externals = {};
for (const f of process.argv.slice(2)) {
  const { samples, sampleRate } = readWav(path.resolve(f));
  externals[f] = analyzeSamples(samples, sampleRate);
}

// ---------- 2c. Tier-3 StudyLog core (actual utils/StudyLog.ts, memory transport) ----------
{
  const sent = [];
  let tick = 0;
  const logger = new StudyLog.StudySessionLogger(
    (kind, payload) => { sent.push({ kind, payload }); },
    () => `2026-01-01T00:00:${String(tick).padStart(2, '0')}.000Z`,
    () => { tick += 1; return tick * 0.5; },
  );
  const header = {
    sessionId: '11111111-2222-4333-8444-555555555555', horseId: 'HORSE-001', conditionCode: 'BLINDED-A', operatorId: 'OP1',
    startedAtIso: '2026-01-01T00:00:00.000Z', versions: { app: 'test', liveModel: 'lyria-realtime-exp', reasoningModel: 'gemini' },
    stimulus: { type: 'frozen', sha256Hex: 'abc123' }, device: { label: 'phone', masterVolume: 0.8 }, calibration: null,
  };
  logger.start(header);
  logger.log('playback', { state: 'playing' });
  logger.log('observation', { note: 'vigilance, ears forward' });
  const packet = logger.stop('operator-stop');
  check('StudyLog: header+events transported in order', sent[0].kind === 'header' && sent.filter((s) => s.kind === 'events').length >= 3);
  check('StudyLog: packet events seq/monotonic/wall present', packet.events.length >= 3 && packet.events[0].seq === 1 && packet.events.every((e) => e.wallIso && typeof e.monoSec === 'number' && e.type));
  check('StudyLog: sessionId sanitize rejects traversal/bad ids', StudyLog.sanitizeSessionId('../etc/passwd') === null && StudyLog.sanitizeSessionId('short') === null && StudyLog.sanitizeSessionId(header.sessionId) === header.sessionId);
  const csv = StudyLog.eventsToCsv(packet.events);
  check('StudyLog: CSV header + quoted data round-trip shape', csv.startsWith('seq,wallIso,monoSec,type,dataJson\n') && csv.includes('observation'));
  const json = JSON.parse(StudyLog.packetToJson(packet));
  check('StudyLog: JSON packet parses with header/events', json.header.sessionId === header.sessionId && Array.isArray(json.events));
  const slm = StudyLog.summarizeSlmText('t,laeq\n0,52\n1,53\n2,51\n');
  check('StudyLog: SLM summary counts rows + head/tail', slm.rows === 4 && slm.head[0] === 't,laeq' && slm.tail[2] === '2,51');
  check('StudyLog: inactive logger log() is a no-op (returns null)', logger.log('x', {}) === null);
}

// ---------- 2d. Tier-4 throttle trailing behaviour (actual utils/throttle.ts) ----------
{
  const { throttle } = await import('../../utils/throttle.ts');
  const calls = [];
  const th = throttle((v) => { calls.push(v); return v; }, 80);
  th(1); th(2); th(3);
  check('throttle: leading call immediate, suppressed calls held', calls.length === 1 && calls[0] === 1, `calls=${JSON.stringify(calls)}`);
  await new Promise((r) => setTimeout(r, 140));
  check('throttle: trailing call fires with LATEST args (final knob position kept)', calls.length === 2 && calls[1] === 3, `calls=${JSON.stringify(calls)}`);
}

// ---------- 3. Tier-0 claim audit over shipped source ----------
const BANNED = [
  'parasympathetic rest', 'parasympathetic nervous', 'myofascial', 'sound therapist',
  'equine-safe', 'equine wellness', 'no percussion: locked', 'equine bodywork',
  'deep parasympathetic', 'encouraging slow breathing', 'co-regulation cadence',
  'equine calm',
];
const SCAN_EXT = new Set(['.ts', '.tsx', '.html', '.json', '.md']);
const SKIP_DIRS = new Set(['node_modules', 'docs', 'scripts', '.git', 'Abysall Motion']);
function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (SCAN_EXT.has(path.extname(e.name))) yield p;
  }
}
const claimHits = [];
for (const file of walk(root)) {
  const rel = path.relative(root, file).replaceAll('\\', '/');
  if (rel.startsWith('public/assets/')) continue; // historical manual, bannered in Tier 0
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const low = line.toLowerCase();
    for (const b of BANNED) {
      if (low.includes(b)) {
        // Allow explicit negations/disclaimer lines (e.g. README "makes no parasympathetic ... claims", "not a veterinary")
        const negated = /not a veterinary|makes no|have not been evaluated|no parasitic/.test(low) || /makes no .*claims/.test(low);
        claimHits.push({ file: rel, line: i + 1, banned: b, negatedDisclaimer: negated, text: line.trim().slice(0, 160) });
      }
    }
  });
}
const assertiveHits = claimHits.filter((h) => !h.negatedDisclaimer);
check('Tier0: no assertive banned claim strings in shipped source', assertiveHits.length === 0,
  assertiveHits.map((h) => `${h.file}:${h.line} "${h.banned}"`).join('; '));

// ---------- 4. Static chain facts (source presence checks) ----------
function readRel(rel) { try { return readFileSync(path.join(root, rel), 'utf8'); } catch { return ''; } }
const helper = readRel('utils/LiveMusicHelper.ts');
const ui = readRel('components/PromptDjMidi.ts') + readRel('index.tsx');
const serverSrc = readRel('server.ts');
const indexSrc = readRel('index.tsx');
const staticFacts = {
  hasDynamicsCompressor: helper.includes('DynamicsCompressorNode'),
  // Tier-1: per-chunk lookahead limiter in Safety.ts applied in processAudioChunks.
  hasLookaheadCeiling: helper.includes('applyLookaheadLimiter') && readRel('utils/Safety.ts').includes('applyLookaheadLimiter'),
  hasMasterVolumeControl: helper.includes('setMasterVolume') && ui.includes('master-volume-changed') && ui.includes('Master volume'),
  hasSplOrLufsMetering: /getUserMedia/.test(helper + ui + indexSrc), // live mic/SLM metering — expected false (needs hardware, WP2); calibration RECORD flow is separate
  hasCalibrationRecordFlow: indexSrc.includes('CALIBRATION_STORAGE_KEY') && ui.includes('calibrationLabel'),
  stopHasFade: /stop\(\)[\s\S]{0,900}linearRampToValueAtTime\(0/.test(helper),
  analyserTapPostDsp: indexSrc.includes('postDspAnalyser') && indexSrc.includes('extraDestination = null'),
  bpmApiFloor60: apiBpm(56) === 60,
  breathSwayDefaultOff: readRel('components/BreathPacer.ts').includes('gentleSwayEnabled = false'),
  singleSourceParams: helper.includes('AUDIO_PARAMS') && ui.includes('AUDIO_PARAMS') && serverSrc.includes('AUDIO_PARAMS'),
  serverVocalizationGate: serverSrc.includes('ALLOW_VOCALIZATION'),
  eqBootDispatch: indexSrc.includes('EQ_UI_DEFAULTS') && indexSrc.includes('setFilterCutoff(EQ_UI_DEFAULTS.high)'),
  frozenCaptureWired: helper.includes('captureFrozen') && indexSrc.includes('freeze-capture') && ui.includes('Frozen Verification Audio'),
  frozenLockedPlaybackWired: helper.includes('playFrozen') && helper.includes('frozenPlaying') && indexSrc.includes('frozenPlaying'),
  studyServerEndpoints: serverSrc.includes('/api/study/sessions') && serverSrc.includes('sanitizeSessionId'),
  studyUiWired: ui.includes('Study Session Log') && indexSrc.includes('study-start') && indexSrc.includes('StudySessionLogger'),
  studyGuardsWired: indexSrc.includes('curation-blocked-during-study') && indexSrc.includes('seed-injection-blocked-during-study'),
  serverHardened: serverSrc.includes('/api/health') && serverSrc.includes('STUDY_TOKEN') && serverSrc.includes('rateLimit'),
  chunkQueueWired: helper.includes('chunkQueue') && helper.includes('processOneChunk') && !helper.includes('= audioChunks[0]'),
  throttleTrailing: readRel('utils/throttle.ts').includes('trailingArgs'),
  deadComponentsQuarantined: !existsSync(path.join(root, 'components', 'VelvetSlider.ts')) && existsSync(path.join(root, 'legacy', 'components', 'VelvetSlider.ts')),
};

check('Tier1: lookahead ceiling wired', staticFacts.hasLookaheadCeiling);
check('Tier1: master volume wired', staticFacts.hasMasterVolumeControl);
check('Tier1: calibration record flow wired', staticFacts.hasCalibrationRecordFlow);
check('Tier1: stop fade present', staticFacts.stopHasFade);
check('Tier1: post-DSP metering wired', staticFacts.analyserTapPostDsp);
check('Tier1: AUDIO_PARAMS single source', staticFacts.singleSourceParams);
check('Tier1: server vocalization gate present', staticFacts.serverVocalizationGate);
check('Tier1: EQ boot dispatch + room init alignment present', staticFacts.eqBootDispatch && approx(ROOM_INIT_AT_DEFAULT.wet, roomGainsSetter(0.45).wet));
check('Tier2: freeze capture wired (helper + index + UI panel)', staticFacts.frozenCaptureWired);
check('Tier2: locked frozen playback wired + studio transport guard', staticFacts.frozenLockedPlaybackWired);
check('Tier3: server study endpoints + sanitize wired', staticFacts.studyServerEndpoints);
check('Tier3: study UI + logger wired', staticFacts.studyUiWired);
check('Tier3: study-mode curation/seed guards wired', staticFacts.studyGuardsWired);
check('Tier4: server auth + rate-limit + health wired', staticFacts.serverHardened);
check('Tier4: ordered chunk queue (no audioChunks[0] drop)', staticFacts.chunkQueueWired);
check('Tier4: throttle trailing implementation present', staticFacts.throttleTrailing);
check('Tier4: dead components quarantined to legacy/', staticFacts.deadComponentsQuarantined);

const results = {
  generatedAt: new Date().toISOString(),
  scope: 'Bench rig only — no animals, no audio hardware. Phone passband is ASSUMED, measure in WP2.',
  dspModel: {
    compressorAt085: c85,
    compressorAt0: compressorParams(0),
    compressorAt1: compressorParams(1),
    eqHighAt058Hz: +eqHighLpfHz(0.58).toFixed(2),
    eqGainDb: { norm0: eqGainDb(0), norm066: eqGainDb(0.66), norm1: eqGainDb(1) },
    apiBpm: { setpoint40: apiBpm(40), setpoint56: apiBpm(56), setpoint96: apiBpm(96) },
    breath426At56: { cycleSec: +b426.cycleSec.toFixed(3), breathsPerMin: +b426.breathsPerMin.toFixed(2) },
    roomAt045: { setter: roomSet, constructorInit: ROOM_INIT_AT_DEFAULT },
  },
  signals: analyses,
  externalWavs: externals,
  claimAudit: { bannedPatterns: BANNED, assertiveHits, disclaimerNegatedHits: claimHits.filter((h) => h.negatedDisclaimer) },
  staticFacts,
  failures,
  verdict: failures.length === 0 ? 'PASS (bench model + Safety/Frozen/StudyLog/throttle + analysis/chroma + Tier0 audit + Tier1-4 static facts)' : 'FAIL — see failures',
};

mkdirSync(path.join(root, 'docs'), { recursive: true });
writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));

// ---------- Report ----------
const bandRows = BANDS.map((b) => `\`${b.id}\``).join(' | ');
const sigRows = Object.entries(analyses).map(([name, a]) =>
  `| ${name} | ${a.peakDbfs} | ${a.rmsDbfs} | ${a.crestDb} | ${a.meanRise10to90Ms ?? '—'} | ${a.transientJumpCount_gt12dB_per5ms} | ${BANDS.map((b) => a.bandSharePct[b.id]).join(' / ')} | ${a.phoneAssumed.approxPctEnergyAtOrBelowAssumedLowEdge} |`
).join('\n');
const extRows = Object.entries(externals).map(([f, a]) => `| ${f} | ${a.peakDbfs} | ${a.rmsDbfs} | ${a.crestDb} | ${a.transientJumpCount_gt12dB_per5ms} |`).join('\n');
const report = `# Verification Rig Report (bench)

Generated: ${results.generatedAt} by \`npm run verify:rig\` (\`scripts/verification-rig/run.mjs\`).
**Scope: bench/code only — no animals, no audio hardware, no SPL-at-ear claim.** Full JSON: \`scripts/verification-rig/out/results.json\` (gitignored WAVs/JSON; regenerate anytime).

**Verdict: ${results.verdict}**${failures.length ? '\n\nFailures:\n' + failures.map((f) => `- ${f}`).join('\n') : ''}

## DSP model (transcribed from \`utils/LiveMusicHelper.ts\`, derived not measured)

- Compressor at Even Dynamics 0.85: threshold ${c85.thresholdDb.toFixed(1)} dB, knee ${c85.kneeDb.toFixed(1)} dB, ratio ${c85.ratio.toFixed(1)}:1, attack ${(c85.attackSec * 1000).toFixed(1)} ms, release ${(c85.releaseSec * 1000).toFixed(0)} ms. At amount 1.0 ratio is 6:1 (code comment says 5:1 — drift noted).
- EQ-high law at norm 0.58 (the OLD UI default) gives ${eqHighLpfHz(0.58).toFixed(0)} Hz; Tier-1 boot default is now EQ_UI_DEFAULTS.high → 5000 Hz, dispatched at startup. EQ-high and Transient Soft still share the same LPF node (last writer wins, documented in UI).
- API BPM: setpoint 40→${apiBpm(40)}, 56→${apiBpm(56)}, 96→${apiBpm(96)}. Delivered tempo unmeasured.
- Breath 4-2-6 at 56 BPM: ${b426.cycleSec.toFixed(2)} s/cycle = ${b426.breathsPerMin.toFixed(1)} breaths/min (counts are beats).
- Room at 0.45: init wet ${ROOM_INIT_AT_DEFAULT.wet.toFixed(4)} / dry ${ROOM_INIT_AT_DEFAULT.dry} == setter law (Tier-1 boot-discontinuity fix).

## Static chain facts (source presence — absence is a finding, not a pass)

| Fact | Present? |
|---|---|
| DynamicsCompressorNode | ${staticFacts.hasDynamicsCompressor} |
| Per-chunk lookahead digital ceiling (Safety.applyLookaheadLimiter, -1 dBFS) | ${staticFacts.hasLookaheadCeiling} (Tier 1; digital ceiling, NOT SPL) |
| In-app master volume control (persisted) | ${staticFacts.hasMasterVolumeControl} |
| Live mic SPL/LUFS metering (getUserMedia) | ${staticFacts.hasSplOrLufsMetering} (expected false — needs SLM hardware, WP2) |
| Calibration reference record flow (tone + measured SPL stored) | ${staticFacts.hasCalibrationRecordFlow} |
| stop() fade-out then source stop | ${staticFacts.stopHasFade} |
| Metering on POST-DSP tap (extraDestination disabled) | ${staticFacts.analyserTapPostDsp} |
| AUDIO_PARAMS single source (helper + UI + server) | ${staticFacts.singleSourceParams} |
| Server VOCALIZATION gate (ALLOW_VOCALIZATION=1 opt-in) | ${staticFacts.serverVocalizationGate} |
| EQ boot-state dispatch (EQ_UI_DEFAULTS at startup) | ${staticFacts.eqBootDispatch} |
| Tier-2 freeze capture wired | ${staticFacts.frozenCaptureWired} |
| Tier-2 locked frozen playback + transport guard | ${staticFacts.frozenLockedPlaybackWired} |
| Tier-3 server study endpoints (JSONL + sanitize) | ${staticFacts.studyServerEndpoints} |
| Tier-3 study UI + logger transport | ${staticFacts.studyUiWired} |
| Tier-3 curation/seed guards during study | ${staticFacts.studyGuardsWired} |
| Tier-4 server auth/rate-limit/health | ${staticFacts.serverHardened} |
| Tier-4 ordered chunk queue | ${staticFacts.chunkQueueWired} |
| Tier-4 throttle trailing | ${staticFacts.throttleTrailing} |
| Tier-4 dead components quarantined | ${staticFacts.deadComponentsQuarantined} |
| Breath sway default off | ${staticFacts.breathSwayDefaultOff} |

## Test signals (48 kHz mono WAVs in \`scripts/verification-rig/out/\`)

Band shares (% energy): ${bandRows}.

| Signal | Peak dBFS | RMS dBFS | Crest dB | Mean rise 10-90% (ms) | >12 dB/5ms jumps | Band shares % (<70 / 70-300 / 300-3400 / 3.4-8k / >8k) | ~% at/below assumed phone low edge* |
|---|---|---|---|---|---|---|
${sigRows}
${extRows ? `\n## External WAVs\n\n| File | Peak | RMS | Crest | Jumps |\n|---|---|---|---|---|\n${extRows}\n` : ''}
\\* Phone column uses the **ASSUMED** placeholder passband in \`scripts/verification-rig/dspModel.mjs\` (${PHONE_ASSUMED_PASSBAND_HZ.low} Hz–${PHONE_ASSUMED_PASSBAND_HZ.high} Hz, status: ${PHONE_ASSUMED_PASSBAND_HZ.status}). It is a hypothesis flag for WP2 measurement with a mic/SLM on the actual phone in an empty barn — not a device specification. Content below the passband (e.g. 30/50 Hz tones, cello fundamentals) may be barely reproduced by a phone speaker; content above it may be rolled off with device processing. Verify before concluding any control is audible.

## Tier 0 claim audit

Assertive banned-phrase hits in shipped source (docs/scripts/legacy excluded; explicit disclaimer negations allowed): **${assertiveHits.length}**.
${assertiveHits.length ? assertiveHits.map((h) => `- ${h.file}:${h.line} — "${h.banned}": ${h.text}`).join('\n') : 'None. Disclaimer-negated mentions: ' + claimHits.filter((h) => h.negatedDisclaimer).length}

## Tier-1 limiter behaviour (actual utils/Safety.ts, tested above)

Constant 0.9 signal and silence→loud step are bounded at the −1 dBFS digital ceiling with lookahead engaging before the peak; edge fades zero chunk ends. This bounds **dBFS**, not SPL at any ear — SPL governance still requires WP2 phone measurements (below). Compressor laws in Safety.ts are cross-checked against the independent dspModel.mjs transcription.

## What happens next (gated)

1. **WP2 with the actual phone**: measure SPL-at-distance, passband/response, and OS volume steps in an empty barn (mic + Class-2 SLM + 94 dB calibrator); replace the assumed passband with data; then set a target SPL with vet/acoustician.
2. **Tier 2 frozen presets**: captured WAV + manifest (SHA-256) download from the UI; analyze any frozen file with this rig (node scripts/verification-rig/run.mjs &lt;file.wav&gt; — includes chroma histogram). Tempo remains UNMEASURED by this rig; do not label a tempo dose from chroma/spectrum alone.
3. **Tier 3 study logging**: session header + ISO/monotonic event stream → server JSONL (\`/api/study/*\`, sanitized session id) + JSON/CSV export; SLM import summary + sync marker + observation notes; curation/seed deviations blocked+logged during sessions. Rendered audio = Tier-2 freeze captured during the session (SHA logged). Server export: \`GET /api/study/sessions/:id/export?format=json|csv\`.
4. **Tier 4 code health**: trailing throttle (final knob positions kept), ordered chunk queue (all chunks processed, decode errors logged), orphan listeners removed, dead components quarantined to \`legacy/components/\`, dead \`createBlob\`/types removed, typed conditioning/Lyria event details, server token auth + rate limits + \`/api/health\` model pinning, \`npm test\` (= this rig) + \`npm run ci\`.
5. Browser-smoke Tier-1/2/3/4 changes (volume, meter, stop fade, freeze, locked playback, study start/stop/export) — headless lint/build/rig cannot hear audio; do this before any barn-adjacent use.
6. WP2 phone measurements in an empty barn; then vet-set SPL target. No animal exposure before ethics + named vet.
`;
writeFileSync(path.join(root, 'docs', 'VERIFICATION_RIG_REPORT.md'), report);
console.log(report);
if (failures.length) process.exit(1);
