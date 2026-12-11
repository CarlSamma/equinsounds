# Abyssal Motion — Generative Acoustic & MIDI Studio

**Abyssal Motion** is a real-time generative instrumental studio (performance instrument), powered by `lyria-realtime-exp` for continuous 48 kHz audio synthesis, OpenRouter prompt curation (default `google/gemini-2.5-flash`, configurable via `OPENROUTER_MODEL`), Web Audio DSP conditioning, and Web MIDI hardware control. Six prompt stems, five creative presets, a human-operator breath pacer, and a pentatonic audition lattice run through a conditioning chain intended to reduce percussive, vocal-like, transient and sub-bass content. **Those intentions are prompt/DSP defaults, not guarantees:** live generation is stochastic and non-reproducible, guards are toggleable in Studio mode, a Tier-1 lookahead ceiling bounds *digital* peaks (−1 dBFS) but there is still no calibrated SPL-at-ear ceiling (see `docs/MODIFICATION_PLAN_Studio_Frozen.md`, WP2).

> **Horses — read first.** Effects of this software on horses have **not been evaluated**. It is **not a veterinary treatment** and makes no parasympathetic, therapeutic, bodywork, or welfare-outcome claims. If you play it near horses: monitor continuously, keep the level modest, keep the speaker out of reach, let the horse move away from the sound field, and stop playback if you observe stress signs (escalating vigilance, pawing, tail-swishing, ear-pinning/flicking, escape attempts). Scientific appraisal: `docs/PHD_REPORT_Equine_Audio_Studio.md`. Any future trial must use the frozen-audio path (pre-rendered, hashed, SPL-calibrated), never live generation — see modification plan, Tier 2.

**Truthful tempo/scale disclosure:** tempo setpoint defaults to `56 BPM` (UI range `40–96`), but the Lyria config API requires `60–200`, so values <60 send `60` with a half-time pulse in the prompt text; delivered tempo is unmeasured. Pentatonic organisation is prompted; the scale enum actually sent is `C_MAJOR_A_MINOR`, and pitch content is unmeasured. The deterministic pentatonic notes in `PentatonicLattice` are a separate oscillator synth, not the generative stream.

---

## Key Capabilities

### 1. Presets, transport & tempo
- **Transport Controls**: Play/Pause, Stop, and Reset Audio Engine in the top bar.
- **Tempo (`40–96 BPM`, default `56 BPM`)**: Step with `-` / `+` (`Shift + Click` adjusts by `±4`). See disclosure above: <60 BPM is sent to the API as `60` plus prompt text.
- **Creative Presets**: `Sparse Strings`, `Warm Interplay`, `Low Density`, `Timber Twilight`, and `Sustained Bed`. Selecting a preset crossfades all 6 stem weights and tunes synthesis density, brightness, room resonance, transient softening, and dynamic evenness. Preset names are musical, not physiological outcomes.
- **Session Timer**: `mm:ss` start/pause/reset timer (counts independently of playback; not logged).

### 2. Acoustic Ensemble Stems & AI Curation
- **6 Rotary MIDI-Assignable Stems** (`-2.00` to `+2.00` weight):
  1. **Nylon-String Acoustic Harp** (`CC 10`) — gentle arpeggios, pentatonic-prompted
  2. **Low Cello Harmonies** (`CC 11`) — soft bowed resonance
  3. **Mellow Viola** (`CC 12`) — smooth legato inner voicings
  4. **Felt Piano** (`CC 13`) — wool-damped chords
  5. **Room Resonance** (`CC 14`) — procedural synthetic reverb flavour (not a measured room)
  6. **Grounding Harmonic Bed** (`CC 15`) — even harmonic support
- Each stem supports independent **Active / Muted** toggling, inline editable prompt text, negative weighting (`< 0` sends an `(EXCLUDE / AVOID)` directive), and a per-stem refinement wand (`POST /api/curate/prompts`).
- **Harmonic Balance Slider**: Blends phrasing focus continuously between **Cello** (`0.0`) and **Harp** (`1.0`).
- **Batch Curation & Arrangement**:
  - `Compose Arrangement` (`POST /api/curate/arrangement`) generates a cohesive 6-stem mix tailored to the selected **Mood Profile** and **Arrangement Preset**.
  - `Refresh Strings` updates stems 1–3; `Refresh Harp & Piano` updates stems 4–5 (felt piano + room resonance slot).

### 3. Creative Spatial, Breath & Pentatonic Controls
- **Acoustic Space (`AcousticSpacePad`)**: 2D XY pad mapping:
  - **X-Axis (`Intimate` ↔ `Timber Hall`, default `CC 26`)**: adjusts Lyria `density` (`0.18–0.63`) and `roomResonance` (`0.15–0.90`).
  - **Y-Axis (`Velvet Warmth` ↔ `Soft Clarity`, default `CC 27`)**: adjusts Lyria `brightness` (`0.18–0.60`) and `transientSoftenerHz` (`2400–7600 Hz`).
- **Breath Pacer (`BreathPacer`)**: **Human-operator** breathing ring scaled to the current BPM setpoint with selectable beat patterns (`4-2-6`, `4-4-4`, `5-0-5` — counts are beats, so at 56 BPM a `4-2-6` cycle lasts ~12.9 s), tap-to-pause/resume, and an optional, default-off **Gentle room air breath sync** toggle that subtly modulates the low-pass cutoff (±~7%). Equine respiratory entrainment has not been tested; do not present this for horses.
- **C Major Pentatonic Lattice (`PentatonicLattice`)**: 11 audition notes (`C3`–`C5`) and 4 chord voicings (`Open Fifth C–G`, `Warm C6/9`, `Gentle Sus2`, `Grounded Cello`) playable with **Nylon Harp** or **Felt Piano** oscillator synthesis through the studio reverb chain. Selecting a voicing also steers the live harmonic hint. This lattice is deterministic; the generative stream is not thereby made pentatonic.

### 4. Acoustic Conditioning DSP Chain & Rack
All streamed 48 kHz audio passes through the Web Audio chain in `utils/LiveMusicHelper.ts`:

```text
outputNode ─▶ Sub-Rumble HPF ─▶ EQ (240 Hz shelf / 900 Hz peak) ─▶ Master LPF ("Transient Soft")
                                                                        │
                    ┌──────────────────────────────────────────────────┴──────────────────────┐
                    ▼                                                                         ▼
                Dry Gain                                                       Procedural Convolver + 2.6 kHz LPF
                    │                                                                         │
                    └──────────────────────────────────────────┬──────────────────────────────┘
                                                               ▼
                                        Compressor ("Even Dynamics") ─▶ Output
```

Tier-1 safety chain (see PhD report §7 and modification plan): each decoded chunk passes a **lookahead digital ceiling (−1 dBFS, 10 ms lookahead, slew-limited release)** plus 10 ms edge crossfades before scheduling — this bounds digital peaks the compressor's 15–45 ms attack cannot catch, but is **not** an SPL guarantee. The graph compressor itself still has no ceiling. Metering now taps **post-DSP** (after compressor/limiter/master gain). `stop()` fades out (0.25 s) then stops scheduled sources; underrun resumes promptly with a fade instead of dropping the chunk. There is an in-app **master volume** (digital gain, persisted) and a **calibration reference flow** (1 kHz tone + operator-entered SPL at 1 m, stored in `localStorage`; no automatic gain change, because no target SPL has been set by a vet/acoustician). Still absent: live SPL/LUFS metering (needs mic/SLM hardware, WP2), and any calibrated safe level at a horse's ear. Until WP2 phone measurements exist, treat conditioning as *intended* reduction, not a safety guarantee.

- **6 Conditioning MIDI Knobs** (`MidiParamKnob`, custom CC assignments persisted in `localStorage`):
  - **Rumble Cut** (`35–150 Hz`, default `70 Hz`, `CC 20`) — 2nd-order high-pass; gentle slope
  - **Transient Soft** (`2000–9000 Hz`, default `5000 Hz`, `CC 21`) — low-pass filter cutoff
  - **Even Dynamics** (`0–100%`, default `85%`, `CC 22`) — compressor amount (threshold/knee/ratio/attack/release mapped in `LiveMusicHelper`)
  - **Room** (`0–100%`, default `45%`, `CC 23`) — procedural synthetic impulse mix (2.1 s noise IR, regenerated per load)
  - **Guidance** (`1.0–6.0`, default `5.2`, `CC 24`) — Lyria `guidance` parameter
  - **Phrase Drift** (`0.10–1.00`, default `0.35`, `CC 25`) — Lyria `temperature` parameter
- **Guards & EQ**:
  - Toggleable `Percussion muted (default)` (`muteDrums`) and `Vocals/Swells guard` (`negativeFilterEnabled`, prompt-text exclusions). Both are user-defeatable in Studio mode — neither is a lock.
  - **Spectral Bus EQ**: two biquads (`Cello Body` 240 Hz shelf, `Harp Mid` 900 Hz peak, −16…+8 dB law) plus an `Air Ceiling` control that drives the same master LPF as Transient Soft (shared node — last writer wins, labelled in UI). Double-click a fader to reset. Boot state is synced at startup (`EQ_UI_DEFAULTS` dispatched in `index.tsx`: EQ ≈0 dB, LPF 5000 Hz). Parameter ranges/defaults for the frontend and server now come from `utils/Safety.ts` (`AUDIO_PARAMS`), rig-checked for sync.
- **Latent Seed Dock (`LatentHistory`)**: periodically captures audio-token snapshots during playback that can be re-injected to ground the model in a previous musical state. Re-injection is not deterministic replay.
- **Master Volume & Calibration (Tier 1)**: volume slider in the conditioning rack (digital gain after the compressor, persisted). `Cal. tone` plays a 1 kHz reference through the full chain; `Calibrate…` records your SPL-meter reading at 1 m as a reference (`abyssal_calibration_v1`). The UI badge reads **UNCALIBRATED** until a record exists. No target SPL is applied automatically.
- **Server guard**: `VOCALIZATION` generation mode is refused by the server (forced to `QUALITY`) unless `ALLOW_VOCALIZATION=1` is set explicitly. Percussion mute remains an explicit Studio toggle.
- **Frozen Verification Audio (Tier 2)**: `Freeze current output` (30/60 s) captures post-DSP audio and downloads a PCM16 WAV + JSON manifest (SHA-256, settings snapshot, master volume at capture; tempo/scale labelled UNMEASURED in the manifest). Loading a frozen WAV plays it through the **locked player** (same limiter/master chain; studio transport refused while it plays; stop via `Stop frozen`). Verify any frozen file with `npm run verify:rig -- <file.wav>` (peak/RMS/bands/chroma) before use. A frozen file becomes a trial dose only at a calibrated SPL (WP2).
- **Study Session Log (Tier 3)**: enter a pseudonymised `horse_id`, operator ID and (blinded) condition code, then `Start session`. Parameter, prompt-text/weight, EQ, breath, timer, playback, preset, volume, frozen hash, observation, sync-marker and deviation events are streamed with ISO wall-clock + monotonic timestamps to the server (`POST /api/study/sessions*` → append-only JSONL in `data/study-logs/`, gitignored; transport failures queue in `localStorage`). `Sync marker` flashes the screen + plays a tone for video/ECG/SPL alignment. SLM log files can be imported (summary + SHA-256 logged). `Stop & export` writes a JSON packet (CSV export button + server `GET /api/study/sessions/:id/export?format=json|csv` also available); rendered audio for a session = a Tier-2 freeze captured during it (hash logged). During an active session, AI curation and seed injection are **blocked and logged as deviations**. Telemetry sidebar now has a working `Export JSON` (previously Purge-only).

---

## Hardware MIDI & Keyboard Controls

### Web MIDI Mapping
1. Click **Connect MIDI** in the top bar and select your controller if multiple devices are attached.
2. Click **MIDI Map** to reveal CC badges across all 6 stem knobs, the XY pad axes (`X` / `Y`), and all 6 conditioning knobs.
3. Click any `CC` badge to enter Learn mode (`Move Knob` / `Move X` / `Move Y`), then turn a physical knob or fader to bind it immediately. Parameter knob mappings persist automatically across sessions.

### Pointer & Keyboard Shortcuts
- **Stem & Conditioning Knobs**: Drag vertically, scroll with mouse wheel, or focus and use `Arrow` keys (`Shift + Arrow` for larger increments).
- **Reset Values**: Press `Delete` / `Backspace` on a focused stem knob to zero it, or double-click any conditioning knob / EQ fader to restore its default setting.

---

## Architecture

- **Frontend (`/index.tsx`, `/components/*`, `/utils/*`)**: Lit Web Components bundled by Vite, Web Audio API DSP graph, Web MIDI dispatcher, and live telemetry sidebar (`Logs`, in-memory only).
- **Server (`/server.ts`)**: Express + `ws` server on port `3000`:
  - `POST /api/curate/prompts` & `POST /api/curate/arrangement` — server-side OpenRouter (`/chat/completions`) calls using `OPENROUTER_API_KEY` (and optional `OPENROUTER_MODEL`, default `google/gemini-2.5-flash`) with JSON schema structured outputs (and automatic fallback for models without `json_schema`), transient retry/backoff, and fast-fail handling on credit/quota errors.
  - `WS /ws/live-music` — bidirectional WebSocket bridge connecting the browser to `lyria-realtime-exp` (`v1beta`) while keeping `GEMINI_API_KEY` strictly on the server (required only for live Lyria audio streaming; OpenRouter does not host `lyria-realtime-exp`).
  - `GET /api/health` — model pinning (`lyria-realtime-exp` / OpenRouter reasoning model), provider/key configuration status, vocalization gate + auth status. Optional hardening (Tier 4): set `STUDY_TOKEN` to require `x-study-token` (or `?token=` on the WS upgrade; browser reads `localStorage abyssal_study_token_v1`) on `/api/curate/*`, `/api/study/*` and WS, with per-IP rate limits (curate 30/min, study 600/min). Unset = unauthenticated local dev (startup warning printed).

---

## Research & verification

- **Scientific appraisal:** `docs/PHD_REPORT_Equine_Audio_Studio.md` — claim-by-claim audit (C1–C18), equine hearing/music literature synthesis, barn-acoustics/SPL workpackage (WP2), falsifiable study designs.
- **Modification plan:** `docs/MODIFICATION_PLAN_Studio_Frozen.md` — Tier 0 (done: these claims/copy) → Tier 1 safety/metering → Tier 2 frozen-audio path → Tier 3 study logging.
- **Bench verification rig:** `scripts/verification-rig/` — headless test-signal generation + WAV/DSP-model analysis + claim audit. Run with `npm run verify:rig`. No animals, no audio hardware. Target transducer for WP2 calibration: **phone speaker** (assumed passband in rig is a hypothesis to measure with mic/SLM in an empty barn, not a fact).

---

## Setup & Scripts

1. Configure `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`, plus `GEMINI_API_KEY` if you want live `lyria-realtime-exp` audio synthesis) in `.env` or your environment (see `.env.example`).
2. Install dependencies and run:

```bash
npm install
npm run dev      # Starts Express + Vite middleware on http://localhost:3000
npm run lint     # Type-checks the project (tsc --noEmit)
npm run build    # Builds the production frontend into dist/
npm run start    # Runs the server in Node
npm run verify:rig  # Bench verification rig (signals + DSP model + claims audit)
npm test            # Same rig as the test suite (Safety/Frozen/StudyLog/throttle + signals)
npm run ci          # lint + test + build
```
