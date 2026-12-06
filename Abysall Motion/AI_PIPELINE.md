
# 🎹 AI Performance Pipeline: Generative Dub Techno

This document outlines the architectural flow and specific integration points where Artificial Intelligence powers the **PromptDJ MIDI** experience. The project utilizes a dual-model approach: a high-frequency generative model for audio synthesis and a reasoning model for live curation.

## 🏗️ High-Level AI Architecture

```mermaid
graph TD
    User([User Interaction]) --> |MIDI/UI| Controller[Logic Controller]
    
    subgraph "Reasoning Layer (Gemini 3 Flash)"
        Controller -->|Genre/Aesthetic Request| GenreAI[Composition Architect]
        Controller -->|Context Analysis| SuggestAI[Creative Suggestion]
        GenreAI -->|JSON Tags| Grid[16-Slot Performance Matrix]
        SuggestAI -->|Production Tag| Grid
    end

    subgraph "Generative Layer (Lyria Realtime)"
        Grid -->|Weighted Latent Vectors| Lyria[Lyria Generative Engine]
        Controller -->|Performance Mode/BPM| Lyria
        Lyria -->|48kHz PCM Streams| AudioOut[Audio Output]
    end

    AudioOut -->|FFT Capture| SuggestAI
```

---

## 1. The Generative Engine (`lyria-realtime-exp`)

The core of the application is the **Lyria Realtime** model. This is a persistent generative process optimized for rhythmic stability and spectral depth.

*   **Process:** The model performs **Latent Space Interpolation**. It doesn't layer sounds like a mixer; it synthesizes a single audio stream that represents the mathematical intersection of all 16 performance tags.
*   **Performance Modulation:** Every performance move (knob turn or mode shift) updates the instruction set, allowing for seamless transitions without typical loop artifacts.
*   **Aesthetic Priority:** Strictly focused on Dub Techno, House, and Minimalist Rhythmic structures. High-entropy noise is used as rhythmic fill, and minor harmonic stabs provide thematic continuity.

---

## 2. Structural Composition (`gemini-3-flash-preview`)

When selecting a set or environment, a reasoning model populates the control surface.

*   **The Composer Persona:** The AI is instructed as an "Elite Dub Techno Producer."
*   **Rhythmic Hierarchy:** 
    1.  **Core Rhythms (1-8):** Focus on kick, sub, shuffled hats, and industrial percussion.
    2.  **Harmonic Stabs (9-12):** Focus on minor chords, delayed leads, and resonant filter sweeps.
    3.  **Spectral Textures (13-16):** Focus on spring reverb washes, tape hiss, and industrial atmosphere.

---

## 3. Intelligent "Creative" Suggestion (`gemini-3-flash-preview`)

The "Magic Wand" feature helps the performer find the "missing frequency" in their track.

*   **Input Data:**
    *   **Audio Snippet:** The actual generated audio output.
    *   **Latent Context:** The current state of all 16 prompt slots.
*   **AI Goal:** "Listen" to the mix and propose a complimentary production tag (e.g., if the high end is sparse, it might suggest "Modulated Shaker Trail").
*   **Constraint:** ABSOLUTELY NO meditative or binaural references. Focus strictly on performance-ready dance music aesthetics.

---

## 4. Performance Modes (System Logic)

The **Protocol Controller** (renamed from therapeutic modes) changes the global behavior of the AI engine.

*   **DROP:** Maximizes sub-bass and kick weights while stripping atmospheric clutter.
*   **PEAK:** Increases rhythmic density and syncopation across all percussive slots.
*   **BREAK:** Drops all drums, forcing the AI to focus on feedback trails and atmospheric washes.
