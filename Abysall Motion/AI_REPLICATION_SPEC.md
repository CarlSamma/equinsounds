
# 🧬 Latent Audio Station: AI Replication Specification (Genre-Neutral POC)

## 1. Project Identity
**Name:** Latent Loop (POC)
**Core Function:** Real-time, infinite, interactive music generation using Latent Space Interpolation.
**Model Stack:** 
- Audio Generation: `lyria-realtime-exp` (Google GenAI)
- Reasoning/Orchestration: `gemini-3-flash-preview`
- Visuals: `gemini-2.5-flash-image`

## 2. Architectural Overview
The application is a client-side Single Page Application (SPA) using **Lit (Web Components)** and **TypeScript**. It connects directly to Google's Generative AI API via WebSockets for audio streaming.

### Data Flow
1.  **User Input**: 
    - 6x knobs (Weights -2.0 to +2.0)
    - Text Prompts (e.g., "Heavy Kick Drum")
    - Global State (Genre, Vibe, Key, Scale, BPM)
    - Energy Protocols (Button array 1-5)
2.  **Logic Layer (`LiveMusicHelper`)**:
    - Aggregates state every 100ms.
    - Constructs a complex **System Instruction** payload.
    - Sends payload to `lyria-realtime-exp`.
3.  **Audio Layer**:
    - Receives Base64 PCM chunks.
    - Decodes to `Float32Array`.
    - Schedules playback via Web Audio API (`AudioBufferSourceNode`) with gapless lookahead.
    - Applies Master Bus processing (LowPass Filter mapped to EQ, Compression).

## 3. Core Component Specification

### A. `PromptDjMidi` (Main UI)
- **Layout**: CSS Grid. Top Bar (Global Controls), Center (Prompt Matrix), Bottom (Visuals/EQ).
- **State**: Holds the `prompts` Map, `playbackState`, `audioLevel`.
- **Interactions**:
    - **Protocol Buttons**: Set `velvetValue` (Pressure/Intensity) from 0.1 to 1.0.
    - **Harmonic Slider**: Sets `harmonicVibe` (Dark <-> Bright).
    - **Key/Scale Toggle**: Enables/Disables strict musical key enforcement.

### B. `PromptController` (The "Slot")
- **Visuals**: Circular Knob (`WeightKnob`) + Text Area + Status LED.
- **Logic**: 
    - Maps knob value (-2 to 2) to prompt weight.
    - "Magic Wand" button triggers `gemini-3-flash-preview` to rewrite the text based on current Genre context.

### C. `LiveMusicHelper` (The Engine)
- **Connection**: Manages `ai.live.music.connect`.
- **Prompt Engineering**:
    - *System Instruction Template*:
      ```text
      GENRE: [User Genre]
      VIBE: [User Vibe]
      ROOT: [Key] [Scale] (or "AI DECISION")
      ENERGY: [Protocol Level]
      HARMONIC BIAS: [Slider Value]
      INSTRUCTION: Mix these elements coherently.
      ```
    - *Weighted Prompts*: Maps UI slots to the model's `weightedPrompts` array.
- **Audio Pipeline**:
    - `decodeAudioData`: Custom raw PCM decoding (no WAV headers).
    - `nextStartTime`: Pointer for sample-accurate scheduling.

## 4. AI Interaction Prompts (Reasoning Layer)

### Feature: "Magic Wand" (Single Slot Suggestion)
**Model**: `gemini-3-flash-preview`
**Prompt**:
> "You are a music producer specializing in [Current Genre]. Suggest 1 production element for a [Rhythm/Melody/Texture] slot. It must fit a [Current Vibe] track. Return JSON: { text: 'string' }."

### Feature: "ARRANGE" (Full Grid Regen)
**Model**: `gemini-3-flash-preview`
**Prompt**:
> "Create a full 6-track arrangement for a [Current Genre] track. 
> Slots 0-2: Rhythm. Slots 3-4: Melody. Slot 5: Atmosphere.
> Return JSON { rhythm: [], melodic: [], atmosphere: [] }."

## 5. File Structure for Replication

```text
/src
  index.tsx                # Entry point, AI initialization, event wiring
  types.ts                 # Interfaces (Prompt, LatentSeed, etc.)
  components/
    PromptDjMidi.ts        # Main Container
    PromptController.ts    # Individual control slot
    WeightKnob.ts          # SVG interaction component
    HarmonicSlider.ts      # Custom UI slider
    LiveLogSidebar.ts      # Debug telemetry
    ... (Visualizers)
  utils/
    LiveMusicHelper.ts     # Wrapper for GoogleGenAI Live API
    AudioAnalyser.ts       # FFT analysis
    MidiDispatcher.ts      # Web MIDI API handler
```

## 6. Critical Implementation Details
1.  **Throttle**: Updates to the generative model MUST be throttled (e.g., 100-200ms) to prevent WebSocket flooding.
2.  **PCM Decoding**: The model returns raw PCM. Do not use standard `decodeAudioData` for MP3/WAV. Use a custom `Float32Array` converter.
3.  **Context**: The reasoning model must always be aware of the *current* genre/vibe state to provide relevant suggestions.

