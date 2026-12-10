# Modification Plan — Concept A (Studio Only) + Frozen Verification Path + Barn Acoustics/SPL

**Companion to:** `PHD_REPORT_Equine_Audio_Studio.md`  
**Status:** For approval. **No code changes until approved.**  
**User decisions locked:** A Studio only · Full PhD report · Frozen audio · Barn acoustics + SPL added.

---

## 1. Decision summary

| Decision | Choice | Practical meaning |
|---|---|---|
| Primary concept | **A — Studio only** | Performance instrument first. Strip equine therapeutic claims. Horses = inspiration, not beneficiaries. |
| Stimulus for science | **Frozen audio only** | Live Lyria = performance (variance documented, no dose claims). Pre-rendered hashed WAV = only trial/verification stimulus. Modes must be visually/copy separated so they can never be blurred. |
| Barn acoustics/SPL | **In scope** | Measure, don’t assume: SPL-at-ear calibration, RT60 survey, placement/agency/masking spec, transducer audibility. Bench (empty barn) before any animal. |

Rejected-for-now (revisit only on WP3 positive signal + vet-authored presets): B locked appliance, C research-instrument-as-product, D hybrid Clinical mode. The frozen/logging infrastructure in Tiers 2–3 is designed so B/C/D *could* be built later without rework — but no Clinical copy ships before evidence.

---

## 2. Tier 0 — Claims, copy, naming (BLOCKING — do first, no behaviour change)

Copy changes only; safe to ship independently. Every external surface: `README.md`, `index.html` meta, `metadata.json`, in-app labels, `server.ts` persona/prompt strings visible in copy, `docs/` legacy specs.

### 2.1 Remove / replace

| Current | Replace with (pattern) |
|---|---|
| “designed for equine wellness… encourages slow breathing and calm parasympathetic rest” (`README:3`, `metadata:3`) | “Real-time generative instrumental studio. Effects on horses have not been evaluated. Not a veterinary treatment.” |
| “Deep Parasympathetic Rest”, “Equine Bodywork”, “myofascial… relaxation”, “sound therapist… parasympathetic regulation” (`server.ts:51-59`) | Acoustic descriptors only: sparse/sustained/low-density. Internal prompt persona → “composer constrained to calm acoustic timbres” (do not market persona) |
| “Equine-Safe” / “Safety & Conditioning” / “Strictly no… prevent startling artifacts” (`README:5`, `LiveMusicHelper` labels) | “Acoustic conditioning (defaults intended to reduce percussive/vocal/transient content; not guaranteed)” |
| “No Percussion: Locked” | “Percussion muted (default)” — it toggles today (`PromptDjMidi:1156-1165`) |
| “56 BPM” as equine dose | “Tempo setpoint 56 BPM; generation API receives ≥60 BPM with half-time prompting; delivered tempo unmeasured” (until verification rig measures it) |
| “C Major pentatonic” (generative stream) | “Pentatonic-prompted; scale sent to model is C major/A minor; pitch content unmeasured” |
| BreathPacer “co-regulation… synchronized” (for horses) | “Human-operator breath pacer. Equine entrainment untested.” |
| Scene outcome names | Creative preset names (keep musical character, drop physiology): e.g. Stall Settling→“Sparse Strings”, Deep Rest→“Low Density”, Bodywork→“Sustained Bed” |
| “48 kHz fidelity” (science framing) | Keep as tech spec only |

### 2.2 Add everywhere horses are mentioned

> Not a veterinary treatment. Monitor the horse continuously; stop playback and remove/quiet the source if you observe signs of stress (vigilance escalation, pawing, tail-swishing, ear-pinning, escape attempts). Keep level modest, speaker out of reach, horse able to move away from the sound field.

Plus (Tier 2 fills numbers): speaker placement/distance/volume guidance — currently absent everywhere.

### 2.3 Naming / legacy hygiene

- Decide brand: own **Abyssal Motion** as Studio brand (coherent) *or* retain “Equine Calm” only with counsel review + disclaimer (name is itself an outcome claim). Update `package.json:2`, `metadata.json:2`, `bun.lock` name accordingly.
- Quarantine (move to `legacy/` with README banner, or delete from `public/`): `Abysall Motion/*` (techno specs), `getStyleInstruction_explain.md` (stale), `esayON.md` (dead features), JanB manual in `public/assets/aistudio/` (VOCALIZATION/128 BPM spec must not ship as if current). Fix teal `#9bf4eb` accents if palette coherence matters commercially.
- Fix slot-semantics mislabels inherited from rhythm grid: stem type `'drums'|'else'`, server `rhythm/melodic/atmosphere`, “Refresh Harp & Piano” actually refreshing Piano+Room (`index.tsx:383-390`). Rename to stems 0–5 semantics.

**Acceptance:** grep for `parasympathetic|myofascial|sound therapist|Equine-Safe|Locked|bodywork` (case-insensitive) returns only changelog/history contexts; disclaimer present in README + UI horse contexts.

---

## 3. Tier 1 — Safety & metering (BLOCKING for any barn-adjacent/demo use)

Goal: make level governable and visible. Even in Studio mode, if a horse may be present, these are required.

| # | Change | Detail / acceptance |
|---|---|---|
| 1.1 | **Master volume + calibration reference** | In-app gain (currently none; output ramps to fixed 1.0, `LiveMusicHelper:839-840`). Bound to a calibration flow: fixed test tone/noise → measured SPL at 1 m & head distance (external SLM entry guided in UI) → stored gain offset per device/speaker profile. Until calibrated, show “UNCALIBRATED LEVEL” warning. |
| 1.2 | **Post-DSP metering** | Move/add analyser tap *after* compressor; display peak/RMS; log `compressor.reduction`, true-peak estimate, short-term loudness (LUFS-like; full BS.1770 = decision). Fix misleading pre-DSP meter (`index.tsx:44-45`). |
| 1.3 | **True ceiling + jump limiting** | Lookahead limiter after compressor (Web Audio has none built-in: implement gain automation/lookahead buffer or document hard ceiling via scheduled gain). Slew-rate limit on programme level. Acceptance: test-signal rig (Report App. C) shows overshoot < agreed dBTP ceiling set by vet+acoustician; no digital guarantee marketed beyond measured. |
| 1.4 | **Stop/fade integrity** | `stop()` ramps gain + suspends/clears scheduled sources (`:847-876` today tails then cuts). Chunk crossfades (≥10 ms equal-power). Underrun: fade to silence + “buffering” state, never drop-and-auto-resume loud. `resetContext` debounced with fade-through-silence option. |
| 1.5 | **Guard integrity (server boundary)** | Server rejects/clamps for any non-Studio path: `muteDrums=true`, mode ≠ VOCALIZATION, temperature/guidance within study ranges. Studio mode may toggle — but UI/copy must say so honestly. Remove/gate `onlyBassAndDrums` pass-through (`server.ts:427-429`). |
| 1.6 | **Single source of truth** | One `AUDIO_PARAMS` table (defaults/ranges/clamps) imported by UI, helper, server validation, README generation. Resolve: BPM (UI 40–96/helper 40–120/API 60–200), HPF (35–150/35–160/40–140/“<60”), LPF (2000–9000/1800–12000/2200–8500), guidance/temp, EQ laws, room init≠setter. Fix boot≠UI dispatch (dispatch EQ/LPF on load or set helper from UI defaults); arbitration for LPF drivers (EQ-high vs knob vs XY vs sway: one owner + synced displays, or separate nodes). |
| 1.7 | **Respite/duration** | Optional silence-gap/duty-cycle + session max with warning; timer wired to actual playback state (today counts while paused, never logged). Values set with vet input; default Studio = behaviour documented, not implied safe. |

**Acceptance:** verification rig (App. C) passes on bench; parameter table in code == UI == docs (grep-verifiable); stop produces no click/tail (recorded test).

---

## 4. Tier 2 — Frozen verification path (required for WP2/WP3/WP4)

| # | Change | Detail |
|---|---|---|
| 2.1 | ** offline render/export** | “Freeze preset” action renders fixed-length WAV (48 kHz) from current Studio settings via offline context or recorded session capture; stores SHA-256 + full settings/prompt/model-version manifest (JSON sidecar). Versioned preset library (semver per file). |
| 2.2 | **Locked playback engine** | Frozen player: play/pause/stop/volume-to-calibration/timer only. MIDI, curation, random weights, seed injection, prompt editing disabled in this mode (or every event logged with source — prefer disable). Ramped onset/offset, gapless loop option with crossfade. |
| 2.3 | **Transducer profiles** | Phone / laptop / barn PA presets established by WP2 audibility mapping (which controls survive which speaker). Speaker placement spec: height/distance/orientation, out-of-reach mounting, escape direction, alarm audibility check. |
| 2.4 | **Stimulus verification tools** | Built-in (or companion script) analysis of frozen WAVs: tempo estimate, pitch-class histogram, spectrum, sub-band energy, onset-transient count, crest/dynamic range. Report per preset; pentatonic/tempo labels only applied if verified within tolerance. |

**Acceptance:** same hash replays bit-identical (playback chain) across machines to <0.5 dB at reference SPL; verification report attached to each preset; WP4 factorial stimuli rendered offline (tempo×scale×timbre, matched SPL) — never live API.

---

## 5. Tier 3 — Study instrumentation (required for WP3 pilot)

Implements Report Appendix B verbatim. Work items:

- **3.1 Session model:** `session_id`, pseudonymised `horse_id`, blinded `condition_code`, operator, ISO-8601 UTC+local + monotonic clocks, app/model/prompt-set versions, stimulus hash, speaker/device/gain/calibration IDs.
- **3.2 Persistent event log:** append-only JSONL/CSV server-side (survives reload); every parameter/text/weight/EQ/breath/pentatonic/playback/timer/filtered/drop/stop-reason event. Bounded, rotated.
- **3.3 Rendered audio per session** (actual output WAV) + SLM log import (LAeq/Lmax 1 s @head) + ambient periods.
- **3.4 Sync:** LED flash + audible click + app marker at start/end; NTP where possible; <1 s alignment across video/ECG/resp/SPL/app.
- **3.5 Export UI:** wire existing `LogViewer` download (dead today) into live sidebar; CSV+JSON; horse-response coding fields (ethogram codes, stop/abort reason) — entered by blinded coder workflow, not free text only.
- **3.6 Study Mode lock** (see 2.2) + deviation log (human entries, neighbour events, weather-logger ref).

**Acceptance:** pilot dry-run (no horses) produces a complete, reload-proof session packet that reconstructs dose + timeline + calibration without operator memory.

---

## 6. Tier 4 — Code health / reproducibility

- Tests: DSP mapping laws, prompt-payload construction (BPM floor, scale enum, exclusions), limiter/ceiling behaviour on test signals, frozen-player hash identity. CI on `tsc` + tests.
- Typed event contracts replacing `(this as any)` stringly wiring (`index.tsx`); remove orphan listeners (`genre/key/scale/mode/muteBass/velvet` dead paths) or re-wire UI; delete/quarantine dead components (`VelvetSlider`, `BpmSlider`, `StyleSlider`, `WeightSlider`, dead `createBlob`, unused `EquineAudioConditioning`/`LatentChunk`, dead `bands-changed`).
- Security/ops: auth + rate-limit on `/api/curate/*` and WS (quota-spending); pin/log model versions (`lyria-realtime-exp`, `gemini-4-hydrogen`); fix leading-edge throttle dropping final values (add trailing call); consume all chunks or document dropping; surface decode/underrun errors to log (today swallowed).
- Dual Lit loading (importmap `esm.sh` vs bundled) — pick one provenance.

---

## 7. Barn acoustics workpackage (WP2) — deliverables feeding Tiers 1–2

1. **Survey:** ≥6 barns × day/night: LAeq/Lmax spectra (⅓-octave), background masking sources, RT60 (impulse/ESS) per barn/zone, dimensions/materials. Deliverable: noise-floor + RT60 dataset (no equine RT60 dataset exists — original contribution).
2. **Level-at-ear model:** SPL vs speaker height/distance/orientation/horse movement; phone vs laptop vs PA transfer; which HPF/LPF/EQ controls remain audible per transducer.
3. **Synthetic vs measured IR:** compare current 2.1 s noise IR against measured barn IRs; decide keep/replace/remove convolver for frozen presets (hypothesis: measured-IR or dry+placement, not double-reverb).
4. **Placement & agency spec:** mounting, distance range, escape/refuge zone, alarm/cue audibility test, cable/chew safety.
5. **Acceptance criteria:** proposed by acoustician + vet (experimental ceiling ≈55–60 dBA LAeq @head with peak limits, ramped onset — *to be ratified*, §Report 6.2), calibration protocol (94 dB@1 kHz calibrator, pre/post), exceedance handling.

No horses in WP2. Bench/empty-barn only until criteria signed.

---

## 8. Sequencing, effort and gates

| Step | Content | Gate to proceed |
|---|---|---|
| 0 | **Tier 0 copy** (days) | User + (if commercial) counsel review of brand/claims → ship copy |
| 1 | **Verification rig build** (Tier 1.2/1.3 instrumentation, App. C tests on bench) | Rig measures current chain end-to-end; baseline report |
| 2 | **Tier 1 safety** (volume/calibration, ceiling, fades, guards, param SoT) | Bench acceptance vs vet/acoustician criteria; empty-barn SPL map |
| 3 | **Tier 2 frozen path + WP2 survey** (parallel) | Frozen presets verified (tempo/pitch/spectrum); WP2 placement spec signed |
| 4 | **Tier 3 logging + Tier 4 health** | Dry-run session packet complete; tests green |
| 5 | **WP3 pilot protocol** (ethics submission: frozen stimulus, sham+pink controls, RMSSD+ethogram, n=12–16) | Ethics + named vet approval; pre-registration |
| 6 | WP3 definitive → WP4/WP6 sub-studies → WP5 only on signal | Pilot SAP decision rules met |

Effort sizing is intentionally not hour-estimated until transducer target (phone/laptop/PA) and ceiling implementation route (built-in lookahead vs external hardware limiter) are chosen — both change Tier-1 scope materially. Indicative: Tier 0 = copy PR; Tier 1 = DSP + UI + rig (largest engineering chunk); Tier 2 = render/player + analysis scripts; Tier 3 = logging/export/sync (largest *study-readiness* chunk); Tier 4 = incremental alongside.

---

## 9. Explicit non-goals (Concept A)

- No “Clinical mode”, preset efficacy claims, horse-ID outcome marketing, or bodywork/grooming therapeutic scenes until WP3+ evidence + vet authorship exist.
- No live-Lyria trial arms. No headphone delivery in barns. No pentatonic/56 BPM/BreathPacer equine claims without WP4/WP6 isolation.
- No SPL “safe threshold” asserted by this plan — criteria come from vet+acoustician+ethics on measured data.

---

## 10. Approval requested

Approve (a) Tier 0 copy direction + brand decision (own Abyssal Motion vs retain Equine Calm with counsel), (b) Tier 1 ceiling route (software lookahead vs hardware limiter) and target transducer(s) for WP2, (c) proceeding to bench verification rig before any animal-related step. On approval, implementation starts at Tier 0 → rig, in that order.

*No application code was modified in producing this plan.*
