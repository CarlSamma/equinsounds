# 🧠 Technical Specification: PromptDJ MIDI AI Pipeline

This document details the architectural implementation of the AI-driven audio synthesis and reasoning engine powering PromptDJ MIDI. The application utilizes a **Dual-Model Cognitive Architecture** to bridge the gap between human language and real-time signal processing.

---

## 1. Core Model Stack

| Layer | Model | Role | Modality |
| :--- | :--- | :--- | :--- |
| **Generative** | `lyria-realtime-exp` | Real-time PCM Audio Synthesis | Text-to-Audio (Stream) |
| **Reasoning** | `gemini-3-flash-preview` | Logic Orchestration & Curation | Text/Audio-to-JSON |

---

## 2. The Generative Stream (Lyria)

The heartbeat of the app is a persistent WebSocket session with the `lyria-realtime-exp` model. Unlike traditional "sample-triggering" software, this is a **Continuous Latent Interpolator**.

### A. Latent Space Interpolation
When multiple "Prompt Knobs" are active, the system does not simply sum audio signals in the time domain. Instead:
1.  **Weight Mapping**: The UI maps knob positions (-2.0 to 2.0) to floating-point weights.
2.  **Context Construction**: Every 100ms (throttled), the `LiveMusicHelper` compiles a `WeightedPromptList`.
3.  **Cross-Attention Synthesis**: The AI engine analyzes the list and finds the mathematical intersection in the model's high-dimensional latent space. If "Mechanical Click" and "Water Drop" are both weighted high, the AI synthesizes a sound that shares the textural properties of both.

### B. Structural Guardrails (Prompt Embedding)
To maintain musicality, the system uses **Command Injection** prefixes based on slot index:
- **Slots 1-8 (Rhythmic)**: Prefixed with `(STRICTLY PERCUSSIVE)`. This guides the model's attention mechanism to allocate energy to transients and temporal regularity.
- **Slots 9-12 (Melodic)**: Prefixed with `(STRICTLY TONAL)`. This forces the model to ignore noisy transients and focus on harmonic stability in the user-selected key (e.g., `F Minor`).
- **Slots 13-16 (Texture)**: Prefixed with `(STRICTLY TEXTURE/FX)`. This allows for high-entropy, non-rhythmic generation.

---

## 3. The Reasoning Loop (Gemini 3 Flash)

While Lyria handles the "How" of the sound, Gemini 3 Flash handles the "What" and "Why."

### A. Multi-modal "Magic" Suggestion
The "Magic Wand" feature uses a multi-modal feedback loop:
1.  **Aural Capture**: The app captures a 4-second WebM snippet of the actual generative output.
2.  **Multimodal Inference**: The audio snippet + current prompt context is sent to Gemini 3 Flash.
3.  **Semantic Analysis**: The AI "listens" to the current mix and determines what frequency or rhythmic component is missing to complete the meditative vibe.
4.  **Result**: It returns a 3-5 word prompt that is semantically complimentary to the existing audio state.

### B. Genre-Driven JSON Orchestration
The "Regen Tags" feature utilizes structured output to populate the 16-slot grid:
- **Constraint Enforcement**: The system instruction requires exactly 16 strings in a specific JSON schema.
- **Stylistic Coherence**: It ensures that if the user selects "Deep Sea," the Rhythmic slots become "muffled bubble pops" while Melodic slots become "submerged sonar sweeps."

---

## 4. Signal Processing & Latent Recall

### A. Temporal Stability (Recall Buffer)
The `latent-history` utility captures 5-second snapshots of the audio stream. When a user clicks a "Recall Chip" (e.g., `H-0xAF3`), the raw audio data is sent back to the generative model as a **reference state**. This allows the AI to "anchor" its current generation to a previous successful state, effectively creating a non-linear undo/redo for generative music.

### B. Global Style Modulation
The **Complexity Slider** maps to a 20-step stylistic array. This changes the **Global Attention Bias** of the model. 
- **Low Complexity**: Bias towards silence, low spectral density, and long attack/decay times.
- **High Complexity**: Bias towards transients, high spectral density, and harmonic complexity.

---

## 5. Deployment Considerations

- **Sampling Rate**: The pipeline operates at 48kHz Stereo for professional-grade fidelity.
- **Control Latency**: Input changes are throttled to 100ms via `throttle.ts` to prevent API saturation while maintaining the "feel" of a real-time hardware instrument.
- **Multi-modal Synchronization**: The `AudioAnalyser` provides a bridge between the generative audio and the UI visuals, ensuring the "Harmonic Topology" visualization reflects the actual spectral energy of the AI's output.
