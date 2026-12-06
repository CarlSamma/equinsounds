
# 🎵 Lo-Fi & Psychedelic Dance: AI Pipeline Definitions

This document defines the sonic architecture for the new "Psy-Fi" direction of the `lyria-realtime-exp` engine.

---

## 1. Genre Definitions

These environments set the **Global Attention Bias** for the AI.

| Environment | Sonic Character | BPM Range |
| :--- | :--- | :--- |
| **Lo-Fi House** | Muffled kicks, bright dusty hi-hats, warm Rhodes chords, tape saturation. | 115-124 BPM |
| **Acid Techno** | Resonant 303 basslines, distorted 909 drums, hypnotic loops. | 128-135 BPM |
| **Psy-Chill** | Dub echoes, organic percussion, slow shuffles, wide stereo pads. | 90-110 BPM |
| **Vaporwave** | Slowed samples, excessive reverb, nostalgic synth leads, neon textures. | 80-100 BPM |
| **Indie Dance** | Punchy acoustic/electronic hybrid drums, catchy bass riffs, upbeat energy. | 118-125 BPM |

---

## 2. Vibe Modifiers

Moods influence the **Texture** and **Effects Chain** simulation.

- **Dusty**: High noise floor, vinyl crackle, reduced high-end (above 12kHz).
- **Trippy**: Heavy use of delays (ping-pong), phasers, and flangers on leads.
- **Saturated**: "Warm" sound, odd-harmonic distortion simulation, soft-clipping transients.
- **Glitchy**: Sharp cuts, granular stutters, digital artifacts, sudden rhythmic shifts.
- **Hypnotic**: Minimal variation, focus on repetitive loops and slow filter evolution.

---

## 3. Prompt Engineering Strategy

### Rhythmic Core (Slots 1-3)
*Template:* `(RHYTHM) Dusty/Crunchy Percussion: [User Prompt]`
- **Goal**: Establish a "lived-in", organic groove.
- **AI Rule**: Focus on imperfections, swing, and "air" around the hits.

### Melodic Hooks (Slots 4-5)
*Template:* `(MELODY) Detuned Analog Synth: [User Prompt]`
- **Goal**: Create nostalgia or psychedelic unease.
- **AI Rule**: Pitch drift, filter wobbles, resonant peaks.

### Spatial Texture (Slot 6)
*Template:* `(TEXTURE) Tape Hiss/Vinyl Crackle: [User Prompt]`
- **Goal**: Glue the mix together with noise.
- **AI Rule**: Constant background texture, side-chained to the kick.
