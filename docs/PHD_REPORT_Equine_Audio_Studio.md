# Generative Audio Played to Horses: Scientific Appraisal of the Equine Calm Application and a PhD Research Programme

**Working title:** *Does intended calm music calm horses? Equine hearing, barn acoustics, generative-audio safety, and the evidentiary status of tempo, scale, timbre and breath-pacing claims in a real-time generative music studio.*

**Status:** Phase-2 synthesis report (swarm audit of the full repository + literature scoping).  
**Concept decision applied (user, Phase 1):** **A — Studio only**, with a **frozen-audio path** for any scientific verification, and a dedicated **barn acoustics / SPL** workpackage.  
**Disclaimer:** This is a research appraisal, not veterinary, legal, or clinical advice. Any animal exposure requires named veterinary oversight and institutional ethics approval. Bibliographic items flagged [B]/[S]/[G] must be retrieved in full before citation in a submitted thesis.

---

## Abstract

Equine Calm is a Lit/Vite + Express/WebSocket generative-music studio that streams `lyria-realtime-exp` audio through a Web Audio DSP chain (high-pass, two-band EQ, low-pass “transient softener”, procedural barn convolver, compressor), with Web MIDI control, six prompt stems, five scenes, a breath pacer, and a pentatonic audition lattice. Its copy claims slow tempo (56 BPM default, 40–96 range), C-major pentatonic organisation, absence of vocals/percussion/transients/sub-bass, and “calm parasympathetic rest”.

This report audits every claim against (a) the code as shipped and (b) the peer-reviewed equine literature. Headline findings:

1. **The two headline dose variables are not delivered as labelled.** Values below 60 BPM are floored to 60 in the generation API payload and exist only as prompt text (“half-time pulse”); the scale enum sent is `C_MAJOR_A_MINOR`, not pentatonic. Tempo and pitch content of the output have never been measured.
2. **There is no calibrated dose.** No SPL, LUFS, true-peak, or master-volume control exists; output level is whatever the OS/device/speaker produces. The only analyser is tapped pre-DSP and is display-only. “Equine-safe” therefore cannot be verified.
3. **The equine literature supports direction, not specifics.** Sudden/unpredictable sound reliably increases vigilance and heart rate (established). Classical/“relaxing” music vs silence/noise shows suggestive, small, confounded effects on some stress indicators. **56 BPM optimality, pentatonic preference, specific timbres, parasympathetic mediation, and breath entrainment in horses are unsupported** — no isolating trials were found. The best tempo study (Oliveira et al. 2024) found no between-treatment tempo effect.
4. **Generative stochasticity defeats reproducibility.** Random IR, random curation weights, experimental model, dropped chunks, and no session recording mean no two sessions deliver the same stimulus — incompatible with a trial dose.

**Concept consequence (Decision A):** reposition honestly as a **generative performance studio** (“Abyssal Motion” heritage is an asset there), strip all therapeutic/parasympathetic/bodywork claims, and treat horses as inspiration, not promised beneficiaries. A **separate frozen-audio verification path** (pre-rendered, hashed loops + calibrated SPL + persistent logging) is specified for any future scientific test — live Lyria must never be the trial stimulus. Barn acoustics (measured RT60/SPL spectra, speaker placement, masking, escape/agency) is a required workpackage, not an assumption: the synthetic 2.1 s noise IR is not a measured barn.

The report proposes falsifiable hypotheses and workpackages WP1–WP7 (audiology, barn acoustics survey, sham-controlled crossover, factorial tempo×scale×predictability, longitudinal cluster trial, entrainment test, agency/individual differences), a recommended core design (within-horse crossover, primary endpoint log-RMSSD with blinded ethogram secondary), ethics/stop criteria, and a tiered modification plan for the app.

---

## Table of contents

1. Introduction and research questions
2. Repository audit: what the app actually does
3. Equine auditory system
4. Behavioural and physiological responses to sound in horses
5. Music and sound enrichment in horses: evidence synthesis
6. Barn acoustics, SPL and safe exposure
7. DSP and generative-audio safety audit
8. Claim-by-claim verdict table
9. Hypotheses and PhD workpackages
10. Recommended study designs, outcomes, ethics and statistics
11. Concept decision A and its consequences
12. Tiered modification plan (summary; detail in MODIFICATION_PLAN)
13. Risks, limitations and open retrieval tasks
14. References (verification-flagged)
15. Appendices: A Parameter table · B Logging spec · C Verification rig · D Glossary

---

## 1. Introduction and research questions

### 1.1 Why this matters

Horses live acoustically in barns for most of their lives. Noise anxiety is common in owner reports and associated with injury (Riva et al. 2022, survey n=1836 [V]). If background sound — music, noise, or silence — systematically changes vigilance, rest, sleep, or stereotypy, then barn audio is a welfare variable, not decoration. Conversely, installing a loudspeaker that plays unpredictable generative audio continuously, at uncalibrated level, to an animal that cannot switch it off, is itself an exposure requiring justification.

### 1.2 Research questions

- **RQ1 (stimulus truth):** What acoustic signal does the app actually deliver at a horse’s ear — tempo, pitch-class content, spectrum, dynamics, peaks, SPL — in a real barn on a real speaker?
- **RQ2 (mechanism):** Is there equine evidence that slow tempo, pentatonic organisation, specific timbres, low-pass/high-pass filtering, reverb, or breath-synchronised modulation change arousal, parasympathetic indices (HRV/respiration), rest/sleep, or stereotypy?
- **RQ3 (causality):** Do reported “music calms horses” effects survive sham-speaker control, blinded scoring, randomised order, and habituation?
- **RQ4 (product concept):** Can one interface serve as performance instrument, barn appliance, and scientific stimulus device simultaneously — and if not, which wins?

### 1.3 Methods of this appraisal

Five parallel read-only audits: (1) codebase/architecture with file:line claim inventory; (2) equine hearing/music literature with verification flags ([V] checked abstract/full text, [B] bibliographic only, [S] secondary only, [G] grey); (3) DSP/safety reconstruction from code with derived values computed from verbatim formulas; (4) outcome-measure and trial-design scoping; (5) product/UX/concept critique. Derived DSP values are labelled *derived*, not measured. No animal work is proposed or authorised by this report.

---

## 2. Repository audit: what the app actually does

### 2.1 Architecture

- **Frontend:** Lit Web Components (`index.tsx`, `components/*` ~19 files, root `PromptDjMidi.ts` ~1241 lines), Vite. Event-router hub `index.tsx` wires ~20 stringly-typed `CustomEvent`s between UI, `LiveMusicHelper`, analyser, logs/toasts.
- **Server:** Express + `ws` (`server.ts`, port 3000). `POST /api/curate/prompts|arrangement` → Gemini (`gemini-4-hydrogen`, strict JSON schema, retry). `WS /ws/live-music` bridges browser ↔ `lyria-realtime-exp` v1beta, keeping `GEMINI_API_KEY` server-side (correct; unauthenticated endpoint binds `0.0.0.0` — anyone reaching the port can spend quota).
- **Generation flow:** weighted prompts (throttled 100 ms, leading-edge only — trailing knob positions dropped) + config (BPM/guidance/density/brightness/temperature/scale/mutes) → Lyria → base64 PCM chunks → client takes **only `audioChunks[0]`**, decodes int16 stereo 48 kHz, schedules with 2.2 s lookahead; late chunks dropped and re-primed (silence then abrupt resumption). Structural changes trigger `resetContext` after 350 ms debounce — a musical discontinuity by design.
- **Latent loop:** every ~4 s a chunk snapshot (base64 tokens + prompt snapshot, max 15) can be re-injected via `sendRealtimeInput`. Activating seeds also overwrites current prompts. This is grounding, not deterministic replay.
- **MIDI:** inbound CC only (`MidiDispatcher`, 0xB0 only, channel ignored downstream), 14 learnable controls. No MIDI out, clock, or notes. Only the 6 conditioning-knob CC map persists (`localStorage`); stem/XY learnings do not.
- **Persistence/logging:** essentially none. Prompts, scenes, EQ, breath, timer, seeds are in-memory `@state`; reload resets to hardcoded defaults. `LogService` is an unbounded in-memory array with locale time strings (no date/ISO/horse/session ID); the only download UI (`LogViewer`) is dead code never imported by the live sidebar (Purge only). No tests, no CI (`lint` = `tsc --noEmit`).

### 2.2 The two headline mislabellings

| Label | Code reality | Evidence |
|---|---|---|
| “56 BPM” (range 40–96) | API payload floors BPM at 60; server clamps 60–200. Sub-60 exists only as prompt text. UI clamp 40–96 vs helper 40–120 disagree. | `LiveMusicHelper.ts:95,386,481-484`; `server.ts:408`; `README.md:13` (admits) |
| “C Major Pentatonic” | Scale enum sent = `C_MAJOR_A_MINOR`; no pentatonic enum exists. Pentatonic-ness is prompt text only. The truly pentatonic element is the separate oscillator `PentatonicLattice` (C3–C5), not the generative stream. | `LiveMusicHelper.ts:109,445-451,489`; `server.ts:46-62`; `PentatonicLattice.ts:14-33` |

**Implication:** tempo and tonality — the app’s two most specific “doses” — are intentions, not verified acoustic properties. Any trial must independently measure tempo (beat tracking/manual annotation) and pitch-class distribution of recorded output.

### 2.3 Legacy residue

Git history: entire equine codebase added in one commit from “Abyssal_Motion UI… to support the new equine wellness”; HEAD is README-only rebrand. Shipped residue includes `package.json` name `0.2-->abyssal_motion`, misspelt folder `Abysall Motion/` documenting *Submerged Melodic Techno* (kick/sub/drops — directly opposite to equine claims), `getStyleInstruction_explain.md` (Acid Techno @128 BPM, stale), `esayON.md` (mic/camera features that no longer exist), and a web-served JanB manual advocating VOCALIZATION, 122–128 BPM, sub-bass — every load-bearing parameter contradicting Equine Calm. Stem type is still `category:'drums'|'else'`; server schema still `rhythm/melodic/atmosphere`; cyan latent-deck accents remain. For Concept A (studio), much of this heritage becomes coherent again — provided equine therapeutic copy is removed (see §11).

### 2.4 Parameter drift

HPF, LPF, BPM, guidance and temperature ranges/defaults differ across UI knobs, helper clamps, `types.ts:44-50` comments, server clamps, scene presets, and README — four sources per parameter. EQ “high” and the Transient knob and the XY pad and breath-sway all drive the *same* master LPF (last writer wins, displays desync); boot state (EQ 0 dB, LPF 5000 Hz) ≠ UI defaults (low/mid ≈ −0.16 dB, high ≈ 4222 Hz via squared mapping), and double-click reset yields 4222 Hz, not 5000 Hz. Room wet/dry init (0.85/0.2025) ≠ setter law at same value (0.86/0.2475). A protocol written from README numbers will not match runtime. **A single source of truth is a Tier-1 fix.**

---

## 3. Equine auditory system

### 3.1 Hearing range and sensitivity — Established range, curve to retrieve

Heffner & Heffner (1983) [B] is the primary audiogram source. Rørvang et al. (2020) [V] summarise: lowest detectable ~50 Hz (humans ~20 Hz), highest ~33 kHz (humans ~20 kHz); pinna gain 10–20 dB. Horses thus have *poorer* low-frequency hearing than humans but *better* high-frequency hearing.

App implications, both directions:

- A 70 Hz HPF does **not** move content out of equine hearing (audible to ~50 Hz, at higher SPL thresholds — exact curve [S], retrieve in WP1).
- A 5 kHz LPF removes a band (≈5–33 kHz) horses hear *better* than humans. That may reduce harshness or remove salient cues — untested either way. “Transient softener” is a misnomer: a 2nd-order LPF is not a transient detector (see §7).

### 3.2 Localisation — Established, surprisingly poor

Heffner & Heffner (1984) [V abstract]: mean error ~22° (noise) / ~30° (clicks) despite large interaural distance. Precise stereo imaging, “room resonance imaging”, and left/right placement claims are therefore weak foundations. Speaker distance/height and the horse’s ability to move away/auditory agency likely matter more than stereo image.

### 3.3 Laterality — Established for calls, unsupported for music

Basile et al. (2009) [B]: socially dependent auditory laterality for conspecific calls. No study found testing ear/hemisphere responses to music or generative timbres. Any “calming hemisphere” placement claim would be unsupported.

### 3.4 Age, breed, hearing loss — Established

BAER literature (Marshall 1985 [V]; Aleman et al. 2014 [V], n=76 clinical series; Wilson et al. 2011 [V]): bilateral/unilateral loss in older horses; causes include temporohyoid osteoarthropathy, otitis, brain disease, congenital sensorineural deafness in Paint Overo (coat-linked). Trial implication: screen hearing status (BAER or validated behavioural screen) as covariate/exclusion; a deaf or unilaterally deaf horse is not a valid “music” subject and must not be used to claim non-response. Ultrasonic pest repellers (>18–32 kHz) fall inside equine range — flag in barn deployment guidance (Rørvang et al. [V]).

### 3.5 Temporal resolution / beat perception — Gap

No equine gap-detection or beat-perception study found in scoping. BAER latency ≠ temporal resolution. The often-cited horse–music synchronisation claim is n=1 preliminary [S]. Patel (2014) [V] cautions beat synchronisation is rare across species. **Do not build a claim on entrainment without WP6.**

---

## 4. Behavioural and physiological responses to sound in horses

**Established (acute):**

- Sudden/unknown sound → vigilance + sympathetic activation, modulated by predictability, novelty, motivation and social context (Janicka et al. 2022a,b, 2023 [V]). Familiarity does not guarantee calm: thunderstorm vs unfamiliar similar sounds produced similar anxiety/vigilance in Konik Polski mares (Wiśniewska et al. 2022 [V]).
- Horses discriminate sound types by HR/behaviour; ear covers lower mean HR overall but do not abolish responses, and vocalisations (whinny ~193 Hz–6.9 kHz) remain salient (Hole et al. 2023, n=18 crossover, 67 dBA [V]).
- Continuous traffic-type noise (54–71 dB vs ~38 dB ambient) suppresses foraging and increases vigilance/HR within days at pasture (Henke-von der Malsburg & König von Borstel 2026, n=20 [V]).
- Music at **80 dB** *elevates* HR in the first minutes (Stachurska et al. 2017, n=26 [V]) — level matters; “music” is not intrinsically calming.

**Measurement caveats:**

- Resting HR context dominates “normal”: ~28–40 bpm (Oliveira context), ~46–50 bpm (handler-held test stable, Hole), ~57.6→66.8 bpm (pasture noise, Henke). HRV LF/HF is **not** a clean parasympathetic meter; the defensible vagal proxy is RMSSD with respiration/posture/activity covariates. Oliveira et al. found **null LF/HF** between/within music treatments [V].
- Salivary cortisol: slow (peak ~15–30+ min), diurnal, sampling-sensitive — credible only pre/+20/+40 min with standardisation. Faecal metabolites integrate ~24–48 h — barn-level/longitudinal only.
- Eye-temperature IRT, peripheral serotonin/calcium: contested, within reference ranges in Oliveira Exp2 (no no-music control), multiple-comparison-prone. Mechanism remains hypothesised by the authors themselves.

**Evidence-quality verdict:** no blinded, sham-controlled, barn-level RCT of generative music was found. Best designs are small crossovers (Hole n=18; Oliveira Exp1 n=9 Greco-Latin) and one large loosely-reported randomised cortisol study (Kędzierski n=120). Most “music calmed them” reports lack sham speakers, so speaker presence, human visits, feeding routines, time of day, and test habituation are competing explanations in nearly every case.

---

## 5. Music and sound enrichment in horses: evidence synthesis

| Study | Design / dose | Finding | Limitation |
|---|---|---|---|
| Kędzierski et al. 2017 [V] | Randomised music n=48 / massage n=48 / control n=24; 120 Arabians, 6 mo, monthly salivary cortisol | Music & massage < control cortisol | Content/SPL/dose poorly specified; no behaviour/HR; confounds; lower-tier journal |
| Oliveira et al. 2024 [V full text] | Exp1 n=9 Greco-Latin: control vs slow 63–83 BPM piano vs moderate 75–107 BPM strings, ≤60 dB, 1 h/d. Exp2 n=10, 7 d bloods | **No between-treatment effect** on HR/RR/eye temp; within-treatment before–during changes only; HRV null | Overlapping tempo ranges; tempo confounded with instrumentation; Exp2 no control; tiny n |
| Stachurska et al. 2017 [V] | n=26; rock/country/relaxing, 25 min ×3 d, **80 dB** | HR elevation acutely; relaxing mildest, rock strongest (first 2–3 min); sex/age effects | High dose; sequence confounds; acute only |
| Hole et al. 2023 [V] | n=18 crossover, 5 sounds ×20 s, 67 dBA | Discrimination by sound; ear covers ↓HR | Seconds-long, held horse — discrimination ≠ enrichment |
| Huo et al. 2021 [V] | n=4 stereotypy horses; ABA 3/9/3 d classical 9:00–14:00 | Ingestion↑, alert/stereotypy affected | n=4; no randomisation/blinding described; period confounds |
| da Fé et al. 2025 [V] | n=8 (4 mares Exp1, 4 geldings Exp2, separate Latin squares); classical/country/new-age/none, 24 min restraint | Mares ↓HR classical & country; geldings different | Sex confounded with experiment; n=4/cell; restraint ≠ rest |
| Eyraud et al. 2024 [V] | 3×12, led route + stressful stimuli ×10 d, **headphones**: same music / pink noise / none | Music relaxing; pink noise intermediate; effect not every day after 7 exposures | Headphone handling novelty; low-visibility journal (verify); route ≠ stable |
| Gueguen et al. 2023 [V] | n=12; commercial “BioHarmonisation” **secret non-audible** array, 2×45 min×3 wk | ↓stereotypies, ↑recumbency/foraging reported | **Stimulus undisclosed → irreproducible**; no sham; before–after confounds. Cautionary case, not support |
| Houpt et al. 2000; Stachurska et al. 2015; Wiśniewska et al. 2019 | — | — | [S]/[B] Primaries to retrieve; do not cite details yet |

**Synthesis:**

- **Genre:** no reliable winner. “Classical/relaxing” is usually mildest acutely; human genre labels bundle tempo, timbre, loudness, familiarity and human presence — none isolated in horses. Snowdon (2021) [V] and Kriengwatana et al. (2022) [V] both urge species-specific acoustic features over genre labels.
- **Tempo:** only Oliveira attempted a tempo contrast — overlapping ranges, instrument confound, between-treatment null. **56 BPM optimality is unsupported.** Note also: musical BPM ≠ equine resting HR (~28–44 bpm) ≠ respiratory rate (~8–16/min). Numeric resemblance to human resting HR (~56) is anthropocentric coincidence, not synchrony.
- **Predictability/repetition:** Janicka (predictability+novelty drive threat) and Wiśniewska 2022 (familiar≈unfamiliar) suggest predictability may matter more than familiarity. Habituation signals conflict: waning by day 7–10 (Eyraud), onset ~1 month/waning 2–3 months (Stachurska via Gueguen [S]). No optimal predictability setting is established; `guidance 5.2 / temperature 0.35` are engineering choices.
- **Silence vs noise vs music:** pink noise intermediate (Eyraud) + traffic noise harmful (Henke) refute both “any sound enriches” and “music specifically heals”. Sham-speaker silence is an essential control — and usually missing.

**Causation warning (explicit):** within-subject HR falls during music may reflect habituation to isolation, time-of-day, feeding/reward anticipation (noted by Oliveira for serotonin), or novelty wearing off. Six-month cortisol falls may reflect yard settling over time. ABA stereotypy falls may be period effects. Together they do not license “56 BPM pentatonic harp causes parasympathetic rest”.

---

## 6. Barn acoustics, SPL and safe exposure

### 6.1 What studies actually used

Playback levels at/near the horse: ≤60 dB (Oliveira, per-stall speaker), 67 dBA (Hole, corner speaker 1.76 m), 80 dB (Stachurska 2017 — HR elevation), >50 dB (Wiśniewska 2022), 54–71 dB traffic vs ~38 dB ambient pasture (Henke). Gueguen: speakers 5 m high, horses ~2.8 m from nearest. **No equine RT60/reverberation dataset was found** — barn RT60/SPL-spectra survey is original-measurement territory (WP2), not a literature number to borrow.

### 6.2 Safe exposure: no standard exists

There is no equine equivalent of human occupational limits. Human 85 dBA criteria must not be transferred (different audiogram, 24-h residency, no hearing protection, documented hearing loss). Directional evidence only: sustained 54–71 dB disruptive noise; 80 dB music acutely elevating HR. A prudent *experimental* starting ceiling — to be ratified by the trial vet/ethics committee against a measured barn-ambient baseline (typically ~40–50 dBA) — is **LAeq ≈ 55–60 dBA at the horse’s head position with low peaks, continuously logged, ramped onset, speaker out of reach, horse always able to move away**. This is a study convention, not a proven safe threshold.

### 6.3 Masking and agency (currently absent from app/docs)

Continuous music can mask conspecific calls (highly salient, Hole), alarms, and handler cues, and prevents hearing approaching threats/people. Speaker placement must preserve an acoustic escape/refuge and alarm audibility. The app contains **no** SPL calibration, distance, placement, volume, or “signs of stress → stop” guidance anywhere — a required addition under any concept (§11–12), and the core of the barn-acoustics workpackage: measure SPL spectra, RT60, background masking (ventilation/yard/traffic) across ≥6 barns day/night; model level at ear vs height/distance/orientation/movement; compare synthetic IR vs measured barn IRs; specify transducer classes (phone speakers reproduce little <150–500 Hz — HPF/cello controls may be inaudible; barn PA reproduces everything plus real modes, with its own limiter — i.e. two cascaded systems).

### 6.4 The synthetic “barn” IR

`buildWarmBarnImpulse(2.1 s, decay 2.8)`: filtered noise, `(1−t)^2.8` envelope (≈ −17 dB at 25%, −34 dB at 50% — *derived*), one-pole smoothing, independent stereo channels, fresh `Math.random()` per load, no normalisation, fixed duration regardless of pad “room size”, wet low-passed at 2600 Hz. No early reflections, modes, per-band decay, or measured barn. Correct label: *warm short reverb flavour*. Into an already reverberant barn it is double-reverb: smears transients (possibly blunting startle) but raises sustained level, smears already-poor localisation, and masks cues. Unvalidated either way.

---

## 7. DSP and generative-audio safety audit

### 7.1 Chain as coded

`Lyria PCM → output gain (1.8 s fade-in; pause 0.8 s fade-out; stop = no fade) → HPF (default 70 Hz, Q0.65, 2nd-order) → EQ low shelf 240 Hz → EQ mid peak 900 Hz Q0.9 → master LPF (default 5000 Hz, Q0.55) → [dry ‖ convolver → 2600 Hz LPF → wet] → compressor → destination`. Analyser tap is **pre-DSP** (display only). Audition oscillators enter at `outputNode` and do pass the chain.

Compressor (“Even Dynamics”, default 0.85): threshold −29.3 dB, knee 37.6 dB, ratio 5.4:1, attack 19.5 ms, release 0.49 s (*derived* from verbatim laws: thr −14−18a, knee 24+16a, ratio 2+4a, attack 15–45 ms, release 0.28–0.53 s). **No ceiling parameter exists in `DynamicsCompressorNode`, no lookahead, no make-up gain, `reduction` never read.** Steady-state 0 dBFS settles ≈ −24 dBFS (*derived estimate*), but the first ~20 ms of a transient passes largely intact.

### 7.2 What the chain cannot guarantee against

1. **Absolute level:** no SPL/LUFS/master volume; EQ can add +8 dB/band; dry+wet can exceed 0 dBFS into the compressor; destination clipping possible. Any digital attenuation is undone by raising OS/device gain. Dose at ear is undefined.
2. **Transients:** <20 ms rises precede gain reduction; LPF only removes >5 kHz (≈ −6 dB/oct, 2nd-order *derived*), preserving 2–4 kHz transients.
3. **Vocal-like formants:** 300–3400 Hz passes HPF and LPF; mid EQ can boost +8 dB @900 Hz. Anti-vocal measures are prompt text + two user toggles (both defeatable; label literally toggles “No Percussion: Locked” → “Percussion: Allowed”) + a `VOCALIZATION` mode still reachable via typed/server path. Prompts are not a content filter; `filteredPrompt` events are logged and ignored.
4. **Low-frequency energy:** 2nd-order HPF ≈ −12 dB @35 Hz, −7 dB @50 Hz at 70 Hz default (*derived*); `muteBass=false`; “<60 Hz” rule is prompt text. Prompted “low cello” fundamentals (~65 Hz↓) sit exactly in the contested band — prompt and filter negotiate against each other.
5. **Swells:** slow crescendos incur only gradual reduction; reverb build-up feeds the same compressor; 0.49 s release can pump.
6. **Discontinuities:** no inter-chunk crossfade; underrun drop+re-prime; `resetContext` on config change; `stop()` leaves up to 2.2 s of scheduled audio tails then cuts abruptly; seed re-injection unscreened.
7. **Quiet-but-salient events:** dissonance, register leaps, voice-like phrases at low level are timbre/pitch problems no filter/limiter fixes. Scale can resolve to `SCALE_UNSPECIFIED`.

### 7.3 Breath pacer audit

Visual ring + optional sway (default **off**) modulating LPF cutoff ×(0.90–1.04) via rAF events. Patterns are *beats*, scaled by 60/BPM: at 56 BPM, 4-2-6 = 12.9 s/cycle ≈ **4.7 breaths/min**; 5-0-5 ≈ 5.6/min — roughly half typical resting equine respiratory rate (8–16/min), i.e. a human slow-breathing pattern transplanted without equine justification. Viewer/partner is unspecified (horse cannot watch a barn laptop screen; handler co-regulation via screen is a different claim). `breathSyncDepth` in `types.ts` is declared, never used. **Verdict: human-operator aid; equine entrainment is an untested hypothesis (WP6), and the manipulation may be sub-threshold at the ear — verify audibility first or drop the equine framing.**

### 7.4 Risk register (summary)

R1 uncontrolled absolute SPL (high) · R2 abrupt stop/restart & chunk clicks · R3 vocal/percussive timbres pass chain · R4 transient overshoot < attack time · R5 LF through gentle HPF + EQ boost (masked on phone speakers = false reassurance) · R6 dropout→abrupt resumption · R7 quiet-but-salient novelty · R8 misleading pre-DSP metering · R9 control desync (4 drivers, one LPF) · R10 continuous exposure, no respite structure. Full register with file:line in swarm audit; ranked safeguards in §12.

---

## 8. Claim-by-claim verdict table

Enforcement: [P] prompt text · [C] Lyria config · [D] deterministic DSP · [T] toggleable · [L] label only. “Measured?” = verified in output audio or in animal. No equine citations exist anywhere in equine code/README.

| # | Claim | Layer | Measured? | Literature grade | Verdict |
|---|---|---|---|---|---|
| C1 | 56 BPM default / 40–96 equine tempo | [P]+[C] | No; API sends ≥60 | Unsupported (no dose–response; Oliveira null) | **Withdraw optimality; disclose delivered behaviour** |
| C2 | C-major pentatonic grounding | [P]; enum is C-major/A-minor | No pitch analysis | Unsupported (no scale-isolation trial) | **Musical constraint only; preference untested** |
| C3 | No vocals | [P][T] | No detector | — (engineering) | **Intention, not guarantee; gate VOCALIZATION path** |
| C4 | No percussion/drums/cymbals | [P][C][T] | No | Directionally sensible (startle lit.) | **Default-on muting, not “Locked”** |
| C5 | No swells / even dynamics | [D]+[P] | No loudness measurement | Speculative proportions | **Compressor ≠ limiter; no ceiling/LUFS** |
| C6 | No sharp HF transients (LPF “softener”) | [D] | No onset measurement | Speculative | **LPF ≠ transient control; attack overshoot remains** |
| C7 | No sub-bass/rumble | [D] HPF only, `muteBass=false` | No sub-band measurement | Speculative; horses hear to ~50 Hz | **Gentle slope; thresholds conflict (35/60/70)** |
| C8 | Barn room resonance | [D]+[P] synthetic IR | No measured barn | Unsupported as barn model | **“Reverb flavour”; measure real barns (WP2)** |
| C9 | Breath patterns / co-regulation / BPM sync | [L]+minor [D], sway default-off | No resp. measurement | Unsupported in horses (n=1 ceiling) | **Reframe as human aid; test or drop (WP6)** |
| C10 | Parasympathetic rest / myofascial / sound-therapy | [P][L] | No endpoint | Speculative→unsupported; HRV null in best study | **Remove therapeutic claims (Concept A)** |
| C11 | Guidance=predictability, temperature=drift semantics | [C] | No mapping validation | Unsupported | **Engineering labels, not equine doses** |
| C12 | Harmonic Cello↔Harp balance | [P] | No | Unsupported | **Creative control** |
| C13 | 48 kHz fidelity | [D] stream format | End-to-end unknown | Irrelevant to equine claims | **Drop from scientific framing** |
| C14 | 3-band Spectral Bus EQ | 2 biquads + LPF-as-band | No | — | **Describe accurately; fix boot≠UI** |
| C15 | Harp/felt-piano audition timbres | [D] osc synth | No acoustic meas. | Unsupported (no timbre trials) | **Synth approximations; creative use** |
| C16 | “Equine-Safe” conditioning | [D][T] | No safety metric/SPL | Unsupported as thresholds | **Rename to conditioning intentions + stop guidance** |
| C17 | Instrument valence (warm harp, soft cello…) | [P] | No timbre classifier | Unsupported | **Prompt intentions** |
| C18 | Latent seeds = “previous calm state” | Mechanism real | “Calm” is labelling | Unsupported | **Rename neutrally** |

**Established positives to retain (directionally):** avoiding sudden loud/unpredictable transients and percussion-like onsets; moderate calibrated level; fade-in; horse agency/escape; gradual scene crossfades (1.6 s); guard defaults ON. These are precautionary engineering, honestly labelled — not proven therapy.

---

## 9. Hypotheses and PhD workpackages

**Primary falsifiable hypothesis (H0-oriented):** *At calibrated 55–60 dBA at the horse’s ear, frozen pentatonic music at a nominal 56 BPM does not reduce pre-registered vigilance/stereotypy or improve HRV/respiratory outcomes versus sham silence, matched pink noise, or tempo/scale controls, once speaker presence, order, and habituation are controlled.* A null result is informative and publishable.

| WP | Question | Core method | Falsifies / decides |
|---|---|---|---|
| WP1 Audiology | Frequency/temporal sensitivity by age/breed/coat; salience of 50–70 Hz & >5 kHz | Tone-BAER + behavioural screens; retrieve Heffner curve | “70 Hz/5 kHz inert for horses” |
| WP2 Barn acoustics | SPL spectra, RT60, masking, level-at-ear model across ≥6 barns | Class-2 SLM + calibrator, impulse/ESS RT60, day/night | “One convolver fits all barns”; sets placement/SPL spec |
| WP3 Acute RCT | Does music beat silence/pink noise acutely? | Within-horse crossover, sham speaker, blinded ethogram, HR/HRV/RR | Acute calming claim |
| WP4 Factorial dose–response | Tempo × scale × predictability (offline-rendered, verified) | 40/56/75/96 BPM × pentatonic/major/atonal × fixed/generative-recorded, matched SPL/timbre | 56 BPM & pentatonic optimality |
| WP5 Longitudinal | Persistence, habituation/wear-off, sleep/stereotypy over 8–12 wk | Stepped-wedge/cluster, actigraphy/video recumbency, faecal metabolites | Long-term welfare claims |
| WP6 Entrainment | Respiratory/HR phase-coherence to beat & breath modulation | Impedance resp. + HR spectra vs phase-shuffled surrogates; audibility check first | Breath-pacer/co-regulation claim |
| WP7 Agency & moderators | Approach/avoidance; hearing status, age, sex, stereotypy, noise-anxiety phenotype | Two-choice/free-movement; pre-specified moderators | Anthropomorphic “preference” from HR alone |

Sequencing: WP2 + engineering verification (freeze stimulus, verify tempo/pitch/spectrum/peaks, breath-sway audibility, SPL chain in empty stall) → WP3 pilot → WP3 definitive (WP4 elements embedded) → WP6 sub-study only if manipulations are real/audible → WP5 only on a positive signal. Do not start with WP5.

---

## 10. Recommended study designs, outcomes, ethics and statistics

### 10.1 Core design (WP3, recommended PhD core)

Within-subject randomised crossover (Williams/Latin-square order), ≥2 repeats/condition, ≥48 h washout, same time window ±1 h. **Conditions (minimum):** (1) sham silence — speaker on, silent, same routine; (2) **frozen** Equine Calm recording (one scene, locked settings, hashed WAV, calibrated SPL); (3) matched-LAeq ambience/pink-noise active control. Fourth arm (tempo/scale control) via WP4. 10–15 min baseline + 30 min exposure, horse alone where safe, remote start.

**Confounders:** handler absent or scripted no-touch protocol (remove “Grooming/Bodywork” scenes from acute trials — touch is a co-treatment); standardise hay/feeding (eating suppresses vigilance), turnout, exercise (~2 h), neighbours, weather (barn T/RH logger), oestrus, medication; vet screen (lameness/pain/respiratory). Temperament/noise-anxiety as pre-specified covariate, not post-hoc subgroup hunting.

**Blinding (honest):** horse cannot be blind to sound and need not be (hearing it *is* the treatment); bias channel is humans. Behaviour coders blinded via muted, renamed, shuffled video with speaker cropped out; double-code ≥20% (κ/ICC reported). HRV editor and statistician blinded until SAP locked.

### 10.2 Outcomes

| Measure | Validity for “parasympathetic” claim | Feasibility / cost | Latency |
|---|---|---|---|
| **HRV RMSSD** (equine ECG girth, artefact-edited blind) + respiration covariate | Best non-invasive vagal proxy; **avoid LF/HF “balance”** | Moderate–high after habituation; ££ reusable kit | 5-min windows |
| **Blinded ethogram:** vigilance, standing rest, recumbency, ear/eye, locomotion, stereotypy events, foraging | Moderate–good if operationalised + reliability | High; ££ cameras | Seconds–min (stereotypy/recumbency need long windows) |
| **Respiratory rate/variability** (impedance band or flank video) | Essential HRV covariate; RR alone ambiguous (rest vs freezing) | Moderate | ≥2–3 min stable |
| Salivary cortisol (pre/+20/+40) | Moderate HPA, slow/diurnal | £/sample + labour | 15–30+ min |
| Faecal metabolites | Integrated HPA | High collection | 24–48 h lag → WP5 only |
| IRT eye/nostril, accelerometry | Low–moderate / good recumbency cross-check | ££–£££ | Instant / continuous |
| Exclude: blood cortisol/catecholamines (perturbation), LF/HF, sAA/skin conductance (unvalidated in horses) | | | |

**Primary endpoint (recommended):** within-session Δ log-RMSSD (mean minutes 10–30 minus 10-min baseline, same posture/activity, artefact-screened), mixed model (horse random intercept; condition, period, order, baseline fixed; respiration/activity covariates). **Key secondary (gatekept):** blinded-video vigilance+locomotion time and standing-rest time. Pre-specified swap rule: if pilot ECG artefact loss >~25% of windows, behaviour becomes primary.

### 10.3 Sample size (honest, pilot-first)

No credible equine-music effect size exists. Paired crossover, α=.05, 80% power: dz=0.8 → ~15 horses; 0.65 → ~21; 0.5 → ~34; 0.4 → ~52. Plan: **pilot n=12–16** (feasibility, artefact rates, variance components) → **definitive ~32–40 completers** (medium effects only). If the yard caps at ~16, frame honestly as pilot/mechanistic. Report CIs, not just p-values. Pre-register (OSF/ARRIVE-aligned), hierarchical secondaries — no 20-outcome fishing.

### 10.4 Ethics and safety

3Rs: existing client/school horses (Replacement); within-subject efficiency (Reduction); habituation, non-invasive measures, calibrated low level, remote stop (Refinement). Institutional animal-welfare review (AWERB/IACUC-equivalent; EU Directive 2010/63 advice in writing — do not self-certify severity class) + owner/yard consent + named vet. **Pre-defined per-horse stop criteria** (panic/escape attempts, wall-kicking, escalating vigilance/locomotion, stereotypy escalation vs own baseline, sweating/trembling, sustained HR far above resting baseline) held by a designated observer (not the laptop operator); stops recorded as outcomes (aversion signal), analysed intention-to-treat, aborts reported per condition. Exposure: calibrated ceiling at ear (see §6.2), ramped onset, speaker out of reach, continuous LAeq/Lmax logging, exceedance = protocol deviation. Exclusions: lameness/pain, respiratory disease, recent sedation/medication, dangerous reactivity. Yard CCTV/human-bystander data protection and insurance in place before Phase 2.

### 10.5 Designs B and C (context)

- **B — Factorial dismantling/entrainment (mechanistic sub-study):** tempo×scale×breath-modulation (+ human-paced-breathing arm to separate device vs human-mediated co-regulation). Only defensible route to 56 BPM / pentatonic / BreathPacer claims individually.
- **C — Stepped-wedge barn cluster (long-term):** 6–10 barns, overnight recumbency, stereotypy, faecal metabolites. Real-world relevance but contamination (sound bleed), confounds, cost. Only on a positive Design-A signal.

---

## 11. Concept decision A and its consequences

### 11.1 Three products in one UI

The repo is simultaneously (1) a MIDI performance instrument (its heritage and actual centre of gravity: ~50 targets, 14 learnable CCs, prompt editing, latent deck, pentatonic auditions), (2) a barn appliance for gloved, interruptible, non-technical handlers (needs: play/stop/volume/preset — volume currently missing; scene tabs hidden <780px on the likeliest device), and (3) a clinical/scientific stimulus device (needs: frozen dose, locked guards, calibration, logging, export — none present). The musician wants variance; the vet/researcher wants invariance; the handler wants invisibility. **Decision A resolves the fight in favour of (1), honestly.**

### 11.2 What A means

- Keep and celebrate the performance surface (Abyssal Motion lineage is coherent here). Horses become optional inspiration/context, not promised beneficiaries.
- **Remove all equine therapeutic copy** (see §12 Tier 0): `README.md:3-5`, `metadata.json:3`, scene/mood labels (“Deep Parasympathetic Rest”, “Equine Bodywork”), server persona (“sound therapist… parasympathetic regulation”, “myofascial relaxation”), “Equine-Safe/Locked/Strictly no…” guarantees, “56 BPM” as equine dose, pentatonic-as-benefit, BreathPacer “co-regulation” for horses. Replace with descriptive acoustic language + explicit “effects on horses have not been evaluated; monitor and stop if stress signs observed” wherever horses are mentioned.
- Brand hygiene: retire `abyssal_motion` from external-facing package/metadata names *or* own it as the Studio brand consistently; fix/quarantine contradictory legacy docs (JanB manual must not ship as a spec for this product); resolve “Equine Calm” name-claim risk with counsel if retained commercially.
- **Frozen-audio path coexists but is labelled differently:** live Lyria = performance (documented variance, no dose claims); frozen WAV playback = verification/research (hashed stimulus, calibrated SPL, logged session). Never blur the two in UI copy or protocol language. This resolves the A×frozen tension without pretending live generation is reproducible.

### 11.3 What A does not mean

A is not a judgement that barn audio is worthless or that research should stop. It is a judgement that *this build, with this copy*, must not be sold or deployed as equine therapy. The PhD programme in §9–10 is precisely the route by which a future, evidence-gated Clinical/loyal mode could be earned — with a named vet/behaviourist authoring presets, frozen audio, and measured outcomes. Until then, any barn playback is at handler risk with explicit stop guidance, calibrated modest level, and agency for the horse.

---

## 12. Tiered modification plan (summary)

Full detail, sequencing, acceptance criteria and effort sizing are in the companion `MODIFICATION_PLAN_Studio_Frozen.md`. Summary:

- **Tier 0 — Claims & copy (blocking, immediate):** descriptive-only language everywhere; remove/replace table in §11.2; add SPL/monitor-stop guidance; truthful tempo/scale disclosure; rename “Locked/Equine-Safe”, scene outcome names; fix JanB/legacy spec shipping.
- **Tier 1 — Safety & metering (blocking for any barn_adjacent use):** in-app master volume bound to calibrated reference; post-DSP tap + true-peak ceiling with lookahead (or explicit non-guarantee + limiter chain), log compressor `reduction`, peaks/LUFS-like short-term loudness; fade-out on `stop()`, chunk crossfades, defined underrun behaviour; server-side lock of drums/vocalization mode for any non-Studio path; single source of truth for ranges/defaults; fix boot≠UI, EQ-high/LPF collision (separate bands or explicit arbitration + display sync).
- **Tier 2 — Frozen verification path:** offline render/export of fixed loops (WAV 48 kHz, hashed, versioned preset library), locked playback engine (no MIDI/curation/randomisation mid-session), transducer presets (phone/laptop/PA) once WP2 establishes audibility, speaker placement/distance spec.
- **Tier 3 — Study instrumentation:** persistent ISO-timestamped append-only logging (session/horse/condition/stimulus hash/calibration+e every parameter/text/event), rendered-audio recording, external SLM log import, cross-device sync (LED+click+marker), export UI wired (resurrect `LogViewer` function), Study-Mode lock.
- **Tier 4 — Code health for reproducibility:** tests for DSP mapping/prompt payload, typed events (replace stringly `(this as any)` wiring), remove/quarantine dead components & orphan listeners, auth/rate-limit on quota-spending endpoints, pin model versions + record them per session.

No Tier may be marketed with efficacy language until its corresponding WP evidence exists.

---

## 13. Risks, limitations and open retrieval tasks

**Limitations of this appraisal:** literature scoping relied on abstracts/full texts available via PubMed/Europe PMC/OpenAlex/Crossref; paywalled primaries flagged [B] were not retrieved (Heffner 1983 curve numbers, Basile 2009, Timney & Macuda 2001 full text, Stachurska 2015, Wiśniewska 2019, Houpt 2000 primaries, Brouček 2014). Journal-quality appraisal (esp. *Int J Equine Sci*, *Pferdeheilkunde*, *MedziWeter*) needs formal risk-of-bias assessment (e.g. SYRCLE/ARRIVE) in the thesis. Derived DSP values were computed from code formulas, not measured acoustically — WP2/verification rig must measure. Sample-size reasoning is explicitly pilot-anchored because no trustworthy effect size exists.

**Risks if claims precede evidence:** misleading-practice exposure (EU/UK/IT) for unsubstantiated welfare/therapeutic claims; drift toward veterinary-device territory if framed as treatment; reputational harm with vets; animal-welfare harm from uncalibrated continuous exposure without agency/stop criteria. Mitigation is Tier 0 + Tier 1 before any external barn deployment, whatever the concept.

**Open decisions requiring human input:** (1) retain/retire “Equine Calm” brand (counsel); (2) target transducer(s) for WP2 (phone/laptop/PA — determines which controls are audible); (3) named vet + acoustician to set acceptance criteria and approve bench-only verification boundary; (4) authoritative clamp site per parameter; (5) research partner yard + ethics route for WP3 pilot. These gate implementation detail, not Tier-0 copy fixes.

---

## 14. References (verification-flagged)

**Auditory system / foundations.** Heffner & Heffner 1983, *Behav Neurosci*, DOI 10.1037/0735-7044.97.2.299 [B] · Heffner & Heffner 1984, *Behav Neurosci* 98:541–554, PMID 6732928 [V] · Timney & Macuda 2001, *JAVMA*, DOI 10.2460/javma.2001.218.1567 [B] · Rørvang, Nielsen & McLean 2020, *Front Vet Sci*, DOI 10.3389/fvets.2020.00633 [V] · Basile et al. 2009, *Anim Cogn*, DOI 10.1007/s10071-009-0220-5 [B] · Rochais et al. 2018, *Sci Rep* 8:10153 [V] · Marshall 1985, *Am J Vet Res*, PMID 4026024 [V] · Aleman et al. 2014, *JVIM*, DOI 10.1111/jvim.12379 [V] · Wilson, Mills & Dzulkarnain 2011, *Aust Vet J*, DOI 10.1111/j.1751-0813.2010.00682.x [V]

**Sound responses / noise / welfare.** Hole et al. 2023, *Animals*, DOI 10.3390/ani13091574 [V] · Janicka et al. 2022, *Med Weter*, DOI 10.21521/mw.6672 [V]; *Animals* 2022, DOI 10.3390/ani12223151 [V]; *Anim Cogn* 2023, DOI 10.1007/s10071-023-01805-x [V] · Wiśniewska et al. 2022, *BMC Vet Res*, DOI 10.1186/s12917-022-03314-4 [V] · Riva et al. 2022, *Animals*, DOI 10.3390/ani12101319 [V] · Henke-von der Malsburg & König von Borstel 2026, *Front Ethol*, DOI 10.3389/fetho.2026.1802957 [V] · Brouček 2014, *Slovak J Anim Sci* [B]

**Music / enrichment.** Kędzierski et al. 2017, *Pferdeheilkunde*, DOI 10.21836/pem20170206 [V] · Stachurska et al. 2015, *JEVS*, DOI 10.1016/j.jevs.2015.06.008 [B] · Stachurska, Śniadek & Janczarek 2017, *Med Weter*, DOI 10.21521/mw.5753 [V] · Huo et al. 2021, *Vet Integr Sci*, DOI 10.12982/vis.2021.023 [V] · Oliveira et al. 2024, *Sci Rep* 14:31311, DOI 10.1038/s41598-024-82637-8 [V] · da Fé et al. 2025, *PLoS ONE*, DOI 10.1371/journal.pone.0323649 [V] · Gueguen et al. 2023, *Animals*, DOI 10.3390/ani13182970 [V] · Eyraud et al. 2024, *Int J Equine Sci*, DOI 10.64292/ijes.102 [V] · Wiśniewska et al. 2019, *JEVS*, DOI 10.1016/j.jevs.2018.12.011 [B] · Houpt et al. 2000 [S — locate primary]

**Sleep / reviews / cross-species.** Greening & McBride 2022, *Front Vet Sci*, DOI 10.3389/fvets.2022.916737 [V] · Kelemen et al. 2021, *Animals*, DOI 10.3390/ani11113189 [V] · Snowdon 2021, *Animals*, DOI 10.3390/ani11092670 [V] · Kriengwatana et al. 2022, *Appl Anim Behav Sci*, DOI 10.1016/j.applanim.2022.105641 [V] · McDermott & Hauser 2007, *Cognition*, DOI 10.1016/j.cognition.2006.07.011 [B] · Patel 2014, *PLoS Biol*, DOI 10.1371/journal.pbio.1001821 [V]

**Repository (primary source for §§2,7).** `README.md`, `metadata.json`, `index.tsx`, `server.ts`, `types.ts`, `components/*`, `utils/LiveMusicHelper.ts` (chain :195-211, DSP :235-267, config :480-494, stop :847-876), `utils/AudioAnalyser.ts`, `utils/LogService.ts`, `Abysall Motion/*`, `public/assets/aistudio/*` — file:line citations throughout §§2,6–8.

---

## Appendix A — DSP parameter table (verbatim defaults; ranges conflict — see §2.4)

| Stage | Default | Code range(s) | Notes |
|---|---|---|---|
| HPF rumble | 70 Hz, Q0.65 | helper 35–160; UI 35–150; types comment 40–140 | 2nd-order; prompt threshold “<60 Hz” |
| EQ low 240 Hz shelf | 0 dB (boot) | −16…+8 dB (norm·24−16) | UI defaults never dispatched at boot |
| EQ mid 900 Hz peak Q0.9 | 0 dB (boot) | −16…+8 dB | |
| LPF transient | 5000 Hz, Q0.55 | helper 1800–12000; UI 2000–9000; types 2200–8500; scenes 3600–5400 | Same node driven by EQ-high (≈4222 Hz @def), XY pad, breath sway |
| Convolver | 2.1 s noise IR, decay 2.8 | wet = room·0.55 (setter); init ×0.45 | Random per load; wet tone LPF 2600 Hz fixed |
| Compressor | a=0.85 → −29.3 dB / 37.6 knee / 5.4:1 / 19.5 ms / 0.49 s (derived) | a 0–1 laws in §7.1 | No ceiling/lookahead; `reduction` unread |
| Fades | in 1.8 s, pause-out 0.8 s | stop: none | Scheduled tails ≤2.2 s lookahead |
| Lyria | BPM56→60 sent, guidance 5.2, density .36, brightness .34, temp .35, QUALITY, muteDrums T, muteBass F | UI/helper/server clamps differ | Scale enum C-major/A-minor |

## Appendix B — Minimal study-ready logging spec (Phase-2 requirement, not implemented)

Session header: `session_id` UUID, pseudonymised `horse_id`, blinded condition code, ISO-8601 UTC+local timestamps, operator ID, app/model/prompt-set versions, stimulus file ID + SHA-256, speaker ID/position/distance, device + locked gain, SLM calibration record. Event stream (append-only, persisted CSV/JSONL, wall + monotonic clocks): every parameter/text/weight change, scene, breath pattern/sway waveform, pentatonic events, playback transitions, timer, filtered/error/drop events, stop reason, human entries, deviations. Plus: rendered WAV per session; external LAeq/Lmax (1 s) at head position + ambient; sync LED/click/marker aligning video/ECG/resp/SPL/app to <1 s. Study Mode disables MIDI/curation/randomisation/seed injection or logs source of every change.

## Appendix C — Verification rig (bench before animals)

Tap points: raw Lyria PCM, post-compressor signal (new tap), acoustic pressure at head position(s); log `reduction` synchronously. Test signals: sweeps 20 Hz–16 kHz; pink bursts; gated impulses 1/5/20/50 ms rise (attack overshoot); LF tones 30/50/70/100 Hz (HPF rejection); formant surrogates 300–3400 Hz; level steps −40→−6 dBFS (swell response); stop/underrun/reset events (discontinuity). Metrics: true-peak dBTP, short-term RMS/LUFS-like, crest factor, ⅓-octave spectrum, gain reduction, LAeq/LCpeak/LZpeak at ≥3 positions + silent barn floor. Calibration: fix all gains, map OS steps → SPL @1 m & @head distance per transducer (phone/laptop/PA) at defaults & extremes; 94 dB@1 kHz calibrator pre/post. Generative audit: long sessions across extremes, classify transients/LF/formant events vs prompt guards. **No animal exposure until vet+acoustician review the acoustic data against criteria they set.**

## Appendix D — Glossary

**BAER** brainstem auditory evoked response · **dBA/LAeq** A-weighted level / equivalent continuous level · **Ethogram** operationalised behaviour catalogue · **LF/HF** HRV low/high-frequency ratio (not a vagal meter) · **LUFS/dBTP** loudness units full scale / true-peak · **RMSSD** root-mean-square of successive RR differences (short-term vagal index) · **RT60** reverberation time to −60 dB · **SLM** sound-level meter · **Frozen stimulus** pre-rendered, hashed, identically replayed audio file (vs live generative stream).

---

*End of Phase-2 synthesis. Companion: `MODIFICATION_PLAN_Studio_Frozen.md`. No application code was modified in producing this report; implementation awaits explicit approval of the modification plan.*
