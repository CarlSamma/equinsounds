# Verification Rig Report (bench)

Generated: 2026-12-11T10:25:18.163Z by `npm run verify:rig` (`scripts/verification-rig/run.mjs`).
**Scope: bench/code only — no animals, no audio hardware, no SPL-at-ear claim.** Full JSON: `scripts/verification-rig/out/results.json` (gitignored WAVs/JSON; regenerate anytime).

**Verdict: FAIL — see failures**

Failures:
- Tier0: no assertive banned claim strings in shipped source readme_easy.md:10 "equine calm"; readme_easy.md:150 "myofascial"; readme_easy.md:241 "parasympathetic rest"; readme_easy.md:241 "equine-safe"

## DSP model (transcribed from `utils/LiveMusicHelper.ts`, derived not measured)

- Compressor at Even Dynamics 0.85: threshold -29.3 dB, knee 37.6 dB, ratio 5.4:1, attack 19.5 ms, release 493 ms. At amount 1.0 ratio is 6:1 (code comment says 5:1 — drift noted).
- EQ-high law at norm 0.58 (the OLD UI default) gives 4222 Hz; Tier-1 boot default is now EQ_UI_DEFAULTS.high → 5000 Hz, dispatched at startup. EQ-high and Transient Soft still share the same LPF node (last writer wins, documented in UI).
- API BPM: setpoint 40→60, 56→60, 96→96. Delivered tempo unmeasured.
- Breath 4-2-6 at 56 BPM: 12.86 s/cycle = 4.7 breaths/min (counts are beats).
- Room at 0.45: init wet 0.2475 / dry 0.86 == setter law (Tier-1 boot-discontinuity fix).

## Static chain facts (source presence — absence is a finding, not a pass)

| Fact | Present? |
|---|---|
| DynamicsCompressorNode | true |
| Per-chunk lookahead digital ceiling (Safety.applyLookaheadLimiter, -1 dBFS) | true (Tier 1; digital ceiling, NOT SPL) |
| In-app master volume control (persisted) | true |
| Live mic SPL/LUFS metering (getUserMedia) | false (expected false — needs SLM hardware, WP2) |
| Calibration reference record flow (tone + measured SPL stored) | true |
| stop() fade-out then source stop | true |
| Metering on POST-DSP tap (extraDestination disabled) | true |
| AUDIO_PARAMS single source (helper + UI + server) | true |
| Server VOCALIZATION gate (ALLOW_VOCALIZATION=1 opt-in) | true |
| EQ boot-state dispatch (EQ_UI_DEFAULTS at startup) | true |
| Tier-2 freeze capture wired | true |
| Tier-2 locked frozen playback + transport guard | true |
| Tier-3 server study endpoints (JSONL + sanitize) | true |
| Tier-3 study UI + logger transport | true |
| Tier-3 curation/seed guards during study | true |
| Tier-4 server auth/rate-limit/health | true |
| Tier-4 ordered chunk queue | true |
| Tier-4 throttle trailing | true |
| Tier-4 dead components quarantined | true |
| Breath sway default off | true |

## Test signals (48 kHz mono WAVs in `scripts/verification-rig/out/`)

Band shares (% energy): `<70 Hz (sub/rumble)` | `70-300 Hz (low body)` | `300-3400 Hz (formant/mid)` | `3.4-8 kHz (presence)` | `>8 kHz (HF)`.

| Signal | Peak dBFS | RMS dBFS | Crest dB | Mean rise 10-90% (ms) | >12 dB/5ms jumps | Band shares % (<70 / 70-300 / 300-3400 / 3.4-8k / >8k) | ~% at/below assumed phone low edge* |
|---|---|---|---|---|---|---|
| sine_30hz | -12 | -15.01 | 3.01 | — | 1 | 100 / 0 / 0 / 0 / 0 | 100 |
| sine_50hz | -12 | -15.01 | 3.01 | — | 1 | 99.95 / 0.05 / 0 / 0 / 0 | 99.98 |
| sine_1000hz | -12 | -15.01 | 3.01 | — | 1 | 0 / 0 / 100 / 0 / 0 | 0 |
| sine_6000hz | -12 | -15.01 | 3.01 | — | 1 | 0 / 0 / 0 / 100 / 0 | 0 |
| chirp_20_16k | -12 | -15.01 | 3.01 | — | 1 | 17.47 / 24.38 / 37.43 / 13.12 / 7.6 | 29.66 |
| pinkish_noise | -6 | -18.44 | 12.44 | — | 1 | 32.02 / 45.87 / 20.17 / 1.18 / 0.77 | 54.95 |
| bursts_rise1ms | -6 | -12.05 | 6.05 | 2 | 10 | 0.01 / 0.03 / 99.96 / 0 / 0 | 0.03 |
| bursts_rise5ms | -6 | -12.16 | 6.16 | 4 | 10 | 0.01 / 0.03 / 99.96 / 0 / 0 | 0.03 |
| bursts_rise20ms | -6 | -12.6 | 6.6 | 12 | 10 | 0.01 / 0.03 / 99.96 / 0 / 0 | 0.03 |
| bursts_rise50ms | -6 | -13.65 | 7.65 | 29 | 10 | 0.01 / 0.04 / 99.95 / 0 / 0 | 0.03 |
| formant_surrogate | -12 | -17.69 | 5.69 | — | 1 | 0 / 35.98 / 64.02 / 0 / 0 | 17.99 |
| level_step_m40_to_m6 | -6 | -12.02 | 6.02 | 1 | 1 | 0 / 0.02 / 99.98 / 0 / 0 | 0.01 |

\* Phone column uses the **ASSUMED** placeholder passband in `scripts/verification-rig/dspModel.mjs` (180 Hz–8000 Hz, status: ASSUMED — TO MEASURE (WP2)). It is a hypothesis flag for WP2 measurement with a mic/SLM on the actual phone in an empty barn — not a device specification. Content below the passband (e.g. 30/50 Hz tones, cello fundamentals) may be barely reproduced by a phone speaker; content above it may be rolled off with device processing. Verify before concluding any control is audible.

## Tier 0 claim audit

Assertive banned-phrase hits in shipped source (docs/scripts/legacy excluded; explicit disclaimer negations allowed): **4**.
- readme_easy.md:10 — "equine calm": Il progetto si chiamava **“Equine Calm”**: un programma che genera musica con
- readme_easy.md:150 — "myofascial": “locked”, “bodywork/myofascial”.
- readme_easy.md:241 — "parasympathetic rest": 7. Che **non restino frasi vietate** (“parasympathetic rest”, “equine-safe”…) nel codice vero.
- readme_easy.md:241 — "equine-safe": 7. Che **non restino frasi vietate** (“parasympathetic rest”, “equine-safe”…) nel codice vero.

## Tier-1 limiter behaviour (actual utils/Safety.ts, tested above)

Constant 0.9 signal and silence→loud step are bounded at the −1 dBFS digital ceiling with lookahead engaging before the peak; edge fades zero chunk ends. This bounds **dBFS**, not SPL at any ear — SPL governance still requires WP2 phone measurements (below). Compressor laws in Safety.ts are cross-checked against the independent dspModel.mjs transcription.

## What happens next (gated)

1. **WP2 with the actual phone**: measure SPL-at-distance, passband/response, and OS volume steps in an empty barn (mic + Class-2 SLM + 94 dB calibrator); replace the assumed passband with data; then set a target SPL with vet/acoustician.
2. **Tier 2 frozen presets**: captured WAV + manifest (SHA-256) download from the UI; analyze any frozen file with this rig (node scripts/verification-rig/run.mjs &lt;file.wav&gt; — includes chroma histogram). Tempo remains UNMEASURED by this rig; do not label a tempo dose from chroma/spectrum alone.
3. **Tier 3 study logging**: session header + ISO/monotonic event stream → server JSONL (`/api/study/*`, sanitized session id) + JSON/CSV export; SLM import summary + sync marker + observation notes; curation/seed deviations blocked+logged during sessions. Rendered audio = Tier-2 freeze captured during the session (SHA logged). Server export: `GET /api/study/sessions/:id/export?format=json|csv`.
4. **Tier 4 code health**: trailing throttle (final knob positions kept), ordered chunk queue (all chunks processed, decode errors logged), orphan listeners removed, dead components quarantined to `legacy/components/`, dead `createBlob`/types removed, typed conditioning/Lyria event details, server token auth + rate limits + `/api/health` model pinning, `npm test` (= this rig) + `npm run ci`.
5. Browser-smoke Tier-1/2/3/4 changes (volume, meter, stop fade, freeze, locked playback, study start/stop/export) — headless lint/build/rig cannot hear audio; do this before any barn-adjacent use.
6. WP2 phone measurements in an empty barn; then vet-set SPL target. No animal exposure before ethics + named vet.
