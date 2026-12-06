
# 🌊 Abyssal Motion (PromptDJ MIDI): 0 to 100 Comprehensive System Description

## 1. Executive Summary
**Abyssal Motion** is a real-time, generative AI music station designed for the specific sub-genre of "Submerged Melodic Techno" (a fusion of Loscil's granular ambient and NTO's melodic propulsion). Unlike standard playlist generators, this application creates a **continuous, gapless, infinite audio stream** by manipulating the latent space of the Google **`lyria-realtime-exp`** model.

It functions as a dual-layer cognitive engine:
1.  **The Generative Layer (Lyria)**: Synthesizes raw PCM audio at 48kHz based on weighted vector instructions.
2.  **The Reasoning Layer (Gemini 3 Flash)**: Acts as a "Virtual Producer," orchestrating the arrangement, suggesting compatible sounds, and maintaining genre coherence.

---

## 2. User Interface & Control Surface

The UI is built using **Lit (Web Components)** and is divided into three primary zones: The Command Deck (Top), The Latent Grid (Center), and The Telemetry/History (Sidebar).

### A. The Command Deck (Top Bar)
This is the global state controller.

1.  **Context Selectors**:
    *   **Zone (Genre)**: Sets the base environmental context (e.g., "Bathyal Zone (800m)", "Marseille Harbor").
    *   **Vibe (Mood)**: Sets the emotional color (e.g., "Plume Dynamics", "Coastal Range Arc").
    *   **Artist**: biases the generation towards specific production styles (Loscil vs. NTO).
    *   **Key**: Sets the tonic root (F, F#, G, etc.). Includes a **Green LED Toggle**:
        *   *ON*: Forces the AI to adhere to the selected key.
        *   *OFF*: Injects `ROOT: AI DECISION / DRIFTING` into the prompt, allowing the model to modulate freely.
    *   **Scale**: Sets the musical mode (Minor, Major, Dorian, etc.). Disabled if Key LED is off.
    *   **BPM**: Global tempo control (60-180 BPM). Note: This is a "soft" control; the model attempts to conform but may drift in ambient modes.

2.  **Protocol Blocks (The "Pressure" Engine)**:
    Replacing the traditional slider, these 5 buttons control the **Hydrostatic Pressure (Velvet Value)**. This value (0.0 to 1.0) fundamentally alters the system instruction sent to the AI.
    *   **ABYSSAL (0.1)**: Sets `velvetValue` to 0.1. Instructs model: "Pure Loscil mode. Muffled granular drones."
    *   **SUBMERGE (0.2)**: Sets `velvetValue` to 0.2. "Breakdown mode. Total beat removal."
    *   **TIDAL (0.5)**: Sets `velvetValue` to 0.5. "Groove mode. Repetitive Mediterranean loop."
    *   **ASCENT (0.75)**: Sets `velvetValue` to 0.75. "Build mode. Opening filters."
    *   **SURFACE (0.9)**: Sets `velvetValue` to 0.9. "Peak mode. Surface Euphoria. Driving rhythmic grit."

3.  **Transport**:
    *   **ARRANGE**: Triggers Gemini 3 Flash to rewrite the entire 6-slot prompt grid for a cohesive track.
    *   **Play/Pause**: Manages the `AudioContext` and WebSocket connection.
    *   **Stop**: Severs the WebSocket and clears buffers.
    *   **Telemetry/Sonar Toggles**: Show/Hide the Log Sidebar and Visualizers.
    *   **DEPTH (Z)**: Enters "Void Mode" (hides UI, shows only background and visualizers).

### B. The Latent Grid (Center)
The core performance surface consists of 6 specific "Prompt Controllers" divided into 3 sonic sections.

1.  **Hydrostatic Core (Slots 0-2)**: Rhythmic foundation (Kick, Sub, Percussion).
2.  **Melodic Propulsion (Slots 3-4)**: Thematic leads (Arps, Plucks).
    *   **Harmonic Slider**: A thin slider specifically for this section. Output 0.0 to 1.0.
        *   *0.0 - 0.2*: Injects "Atonal, Dark, Cold" into the system prompt.
        *   *0.8 - 1.0*: Injects "Major, Euphoric, Warm" into the system prompt.
3.  **Abyssal Texture (Slot 5)**: Atmospheric wash (Pads, Drones).

**Per-Slot Controls:**
*   **Weight Knob**: Controls the "loudness" or "influence" of that specific text prompt in the latent mix. Range: -2.0 (Negative Prompting) to +2.0 (Strong Positive).
*   **Active LED**: Green dot. If OFF, the prompt is removed from the weighted list sent to the AI.
*   **Text Input**: Editable text defining the sound (e.g., "Muffled 4/4 Heartbeat Thud").
*   **Magic Wand**: Triggers `gemini-3-flash-preview` to analyze the current *context* (Genre + Vibe) and rewrite *only this specific slot* with a professional production tag.

### C. The Spectral Footer
*   **Live Equalizer**: 3-band controls.
    *   **High Band Special Function**: The High Band slider is mapped to the **Master Low-Pass Filter Cutoff**. Dragging it down muffles the entire mix (underwater effect); dragging it up brightens it.
*   **Visual Projection**: Controls for the background image generation style (Abstract, Cybernetic, etc.).

---

## 3. The AI Engine Room (Backend Logic)

### A. The Generative Model: `lyria-realtime-exp`
This model does not play MP3s. It generates audio token by token.

**Input Payload (Sent every ~100ms via `LiveMusicHelper`):**
The app constructs a complex "System Instruction" string based on the current state:
```text
HYDROSTATIC ZONE: [Genre]. VIBE: [Mood]. 
ROOT: [Key] [Scale] (or "ATONAL/AI DECISION").
HARMONIC VIBE: [From Slider description].
TEMPO: [BPM].
PRESSURE GRADIENT: [Based on Protocol Button].
CORE AESTHETIC: Submerged Melodic Techno...
CRITICAL MIXING: 1. MUFFLED SOUNDS. 2. NO FREQUENCIES ABOVE 10KHZ...
MODE: [Protocol Name].
```
+ **The Weighted Prompts**:
```json
[
  { "text": "(HYDRO-RHYTHM) Submerged Percussion: [Slot 0 Text]", "weight": [Knob Value] },
  { "text": "(HYDRO-MELODY) Looping Lead: [Slot 3 Text]", "weight": [Knob Value] },
  ...
]
```

**Output Stream:**
*   Format: Raw PCM Audio.
*   Sample Rate: 48kHz (downsampled to 16kHz for some internal logic, upsampled for playback).
*   Structure: Chunks of `base64` encoded audio data.

### B. The Reasoning Model: `gemini-3-flash-preview`
Used for logic, not audio.

1.  **"Magic Wand" / Randomize Logic**:
    *   **Prompt**: "As an elite Submerged Melodic Techno Producer... suggest production tags... MUFFLED, HYDROSTATIC, REPETITIVE."
    *   **Output**: JSON array of strings.
2.  **"ARRANGE" Logic**:
    *   **Prompt**: "Generate a cohesive 6-track arrangement list... MOOD: AMBIENT DANCE... Return JSON with 'rhythm', 'melodic', 'atmosphere'."
    *   **Output**: Completely replaces all 6 slots with a curated set.

### C. The Visual Model: `gemini-2.5-flash-image`
*   **Trigger**: Every 60 seconds (if playing) or upon manual toggle.
*   **Prompt**: constructed dynamically based on `Active Prompts` + `Image Config` (e.g., "Cybernetic style, deep sea currents, void black palette...").
*   **Output**: Base64 Image string, rendered to the background layer.

---

## 4. Signal Processing Chain (Audio Path)

1.  **WebSocket Receive**: `LiveMusicHelper` receives `LiveMusicServerMessage`.
2.  **Decoding**: Custom `decodeAudioData` function converts raw Base64 PCM -> Float32Array -> AudioBuffer.
3.  **Scheduling**: `nextStartTime` pointer ensures gapless playback by scheduling the next chunk exactly at the end of the previous one.
4.  **Web Audio Graph**:
    *   `SourceNode` (The generated chunk)
    *   `GainNode` (Volume)
    *   **`BiquadFilterNode` (Master Low Pass)**: This is critical. It defaults to ~8500Hz. The "High" EQ slider modulates this frequency from 150Hz (totally muffled) to 12000Hz (open).
    *   `DynamicsCompressorNode`: Glues the mix together (Ratio 4:1, Threshold -22dB).
    *   `Destination`: Speakers.
    *   `AnalyserNode`: Taps the signal for the Visualizers.

---

## 5. Data Structures & State

### The `LatentSeed`
The app has a "Time Travel" feature. Every 4 seconds (throttled), if audio is playing, the app captures a snapshot:
*   **ID**: Timestamp.
*   **Prompts**: The exact state of all 6 slots (text + weights).
*   **AudioToken**: The specific base64 chunk generated at that moment.

**Interaction**:
*   The `LatentHistory` sidebar lists these seeds.
*   **Click**: Recalls the text/weights to the UI.
*   **Double Click**: "Injects" the saved Audio Token back into the AI input stream (`session.sendRealtimeInput`). This forces the AI to "ground" its next generation in that specific audio moment, allowing for "looping" or "branching" from a favorite sound.

---

## 6. Functional Workflows (0 to 100)

1.  **Initialization**:
    *   App loads. `PromptDjMidi` initializes with 6 default "Submerged" prompts.
    *   User enters API Key (handled via env var in this code).
2.  **Setup**:
    *   User selects "Marseille Harbor" (Zone) and "Plume Dynamics" (Vibe).
    *   User clicks **ARRANGE**. Gemini 3 Flash populates the grid with 6 coherent tags.
3.  **The Drop**:
    *   User clicks **ABYSSAL** Protocol. Pressure drops to 0.1.
    *   User clicks **Play**.
    *   Lyria starts generating deep, beatless, granular drones.
4.  **The Build**:
    *   User clicks **ASCENT** Protocol. Pressure jumps to 0.75.
    *   User manually turns up the Weight Knob on Slot 0 ("Submerged Kick").
    *   Lyria morphs the drone into a driving 4/4 rhythm.
5.  **Tuning**:
    *   User feels the track is too "dark." They slide the **Harmonic Slider** to the right (Bright).
    *   User wants a specific sound. They type "Sonar Ping" into Slot 5 and turn the weight to 1.5.
6.  **The Peak**:
    *   User clicks **SURFACE** Protocol. High energy.
    *   Visuals generate a new "Neon Haze" background.
7.  **Recall**:
    *   User liked a moment 10 seconds ago. They double-click the seed in the sidebar.
    *   The audio glitches briefly as the old token is injected, and the music re-evolves from that specific point.

