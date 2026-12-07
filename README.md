# Equine Calm — Barn Acoustic & MIDI Studio

**Equine Calm** is a real-time generative acoustic studio built for equine wellness, barn relaxation, bodywork, and calm parasympathetic rest. Powered by `lyria-realtime-exp` for continuous 48 kHz audio synthesis, `gemini-4-hydrogen` for prompt curation, Web Audio DSP conditioning, and Web MIDI hardware control, the studio produces an unhurried, instrumental-only soundscape anchored at **56 BPM** in **C Major Pentatonic**.

The interface is strictly audio-focused (no visual generators or canvas visualizers) and designed to prevent startling sonic artifacts: **no vocals, no percussion or drums, no cymbals, no sudden volume swells, no sharp high-frequency transients, and no heavy sub-bass rumble**.

---

## Key Capabilities

### 1. Barn Wellness Scenes & Transport
- **Transport Controls**: Play/Pause, Stop, and Reset Audio Engine in the top bar.
- **Equine Tempo (`40–96 BPM`, default `56 BPM`)**: Step tempo with `-` / `+` (`Shift + Click` adjusts by `±4`). Because the Lyria config API requires `bpm` within `60–200`, tempos below `60 BPM` send `60` to the session config while enforcing the slower half-time pulse in the weighted style guide.
- **Barn Wellness Scenes**: Toggle between `Stall Settling`, `Grooming & Bonding`, `Deep Rest`, `Twilight Barn`, and `Equine Bodywork`. Selecting a scene smoothly crossfades all 6 stem weights and tunes synthesis density, brightness, barn room resonance, transient softening, and dynamic evenness.
- **Session Timer**: Built-in `mm:ss` start/pause/reset timer for barn relaxation and bodywork sessions.

### 2. Acoustic Ensemble Stems & AI Curation
- **6 Rotary MIDI-Assignable Stems** (`-2.00` to `+2.00` weight):
  1. **Nylon-String Acoustic Harp** (`CC 10`) — warm, gentle arpeggios in C major pentatonic
  2. **Low Cello Harmonies** (`CC 11`) — soft bowed wood resonance
  3. **Mellow Viola** (`CC 12`) — smooth legato inner voicings
  4. **Felt Piano** (`CC 13`) — subtle wool-damped chords
  5. **Wooden Barn Room Resonance** (`CC 14`) — warm natural acoustic bloom
  6. **Grounding Harmonic Bed** (`CC 15`) — even, unhurried harmonic support
- Each stem supports independent **Active / Muted** toggling, inline editable prompt text, negative weighting (`< 0` sends an `(EXCLUDE / AVOID)` directive), and a per-stem refinement wand (`POST /api/curate/prompts`).
- **Harmonic Balance Slider**: Blends phrasing focus continuously between **Cello** (`0.0`) and **Harp** (`1.0`).
- **Batch Curation & Arrangement**:
  - `Compose Arrangement` (`POST /api/curate/arrangement`) generates a cohesive 6-stem mix tailored to the selected **Mood Profile** and **Arrangement Preset**.
  - `Refresh Strings` updates stems 1–3; `Refresh Harp & Piano` updates stems 4–5.

### 3. Creative Spatial, Breath & Pentatonic Controls
- **Barn Acoustic Space (`AcousticSpacePad`)**: 2D XY pad mapping:
  - **X-Axis (`Intimate Stall` ↔ `Timber Hall`, default `CC 26`)**: adjusts Lyria `density` (`0.18–0.63`) and `roomResonance` (`0.15–0.90`).
  - **Y-Axis (`Velvet Warmth` ↔ `Soft Clarity`, default `CC 27`)**: adjusts Lyria `brightness` (`0.18–0.60`) and `transientSoftenerHz` (`2400–7600 Hz`).
- **Equine Breath Pacer (`BreathPacer`)**: Co-regulation breathing ring synchronized to the current BPM with selectable cadences (`4-2-6`, `4-4-4`, `5-0-5`), tap-to-pause/resume, and an optional **Gentle room air breath sync** toggle that softly modulates the low-pass cutoff with the breathing cycle.
- **C Major Pentatonic Lattice (`PentatonicLattice`)**: 11 audition notes (`C3`–`C5`) and 4 chord voicings (`Open Fifth C–G`, `Warm C6/9`, `Gentle Sus2`, `Grounded Cello`) playable with **Nylon Harp** or **Felt Piano** Web Audio synthesis through the studio's barn reverb chain. Selecting a voicing also steers the live Lyria harmonic hint.

### 4. Equine-Safe DSP Chain & Conditioning Rack
All streamed 48 kHz audio passes through a dedicated Web Audio conditioning chain in `utils/LiveMusicHelper.ts`:

```text
outputNode ─▶ Sub-Rumble HPF ─▶ 3-Band EQ (240 Hz / 900 Hz) ─▶ Transient Softener LPF
                                                                       │
                    ┌──────────────────────────────────────────────────┴──────────────────────┐
                    ▼                                                                         ▼
                Dry Gain                                                       Warm Barn Convolver + 2.6 kHz LPF
                    │                                                                         │
                    └──────────────────────────────────────────┬──────────────────────────────┘
                                                               ▼
                                               Even-Dynamics Soft Limiter ─▶ Output
```

- **6 Conditioning MIDI Knobs** (`MidiParamKnob`, custom CC assignments persisted in `localStorage`):
  - **Rumble Cut** (`35–150 Hz`, default `70 Hz`, `CC 20`) — high-pass filter removing low barn rumble
  - **Transient Soft** (`2000–9000 Hz`, default `5000 Hz`, `CC 21`) — low-pass filter rounding sharp plucks/attacks
  - **Even Dynamics** (`0–100%`, default `85%`, `CC 22`) — soft compressor/limiter preventing volume swells
  - **Barn Room** (`0–100%`, default `45%`, `CC 23`) — procedural wooden barn impulse-response reverb mix
  - **Predictability** (`1.0–6.0`, default `5.2`, `CC 24`) — Lyria `guidance` adherence
  - **Phrase Drift** (`0.10–1.00`, default `0.35`, `CC 25`) — Lyria `temperature` variation
- **Safety Guards & Spectral Bus EQ**:
  - Toggleable `No Percussion: Locked` (`muteDrums`) and `No Vocals & Swells Guard: On` (`negativeFilterEnabled`).
  - Three-band **Spectral Bus EQ** (`Cello Body`, `Harp Mid`, `Air Ceiling`); double-click any fader to reset to neutral.
- **Latent Seed Dock (`LatentHistory`)**: Periodically captures calm audio token snapshots during playback so previous harmonic states can be pinned and re-injected into the live session.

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

- **Frontend (`/index.tsx`, `/components/*`, `/utils/*`)**: Lit Web Components bundled by Vite, Web Audio API DSP graph, Web MIDI dispatcher, and live telemetry sidebar (`Logs`).
- **Server (`/server.ts`)**: Express + `ws` server on port `3000`:
  - `POST /api/curate/prompts` & `POST /api/curate/arrangement` — server-side `@google/genai` calls using `gemini-4-hydrogen` with `ThinkingLevel.LOW`, strict JSON schemas, transient retry/backoff, and fast-fail handling on daily quota limits.
  - `WS /ws/live-music` — bidirectional WebSocket bridge connecting the browser to `lyria-realtime-exp` (`v1beta`) while keeping `GEMINI_API_KEY` strictly on the server.

---

## Setup & Scripts

1. Configure `GEMINI_API_KEY` in your environment (see `.env.example`).
2. Install dependencies and run:

```bash
npm install
npm run dev      # Starts Express + Vite middleware on http://localhost:3000
npm run lint     # Type-checks the project (tsc --noEmit)
npm run build    # Builds the production frontend into dist/
npm run start    # Runs the server in Node
```