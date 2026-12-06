# 🧘 Binaural Cravings: Therapeutic AI Sound Station

**Binaural Cravings** is a specialized real-time generative music dashboard designed to support alcohol craving management through neurological sound entrainment. Powered by the experimental `lyria-realtime-exp` model and Google Gemini, it synthesizes high-fidelity audio streams that adapt to user-defined therapeutic needs.

## 🚀 Overview

The application functions as a "Therapeutic DJ" station where descriptive language and weighted intensities are combined in the AI's latent space to create gapless, immersive soundscapes.

### 🧠 Therapeutic Core
- **Cardiac Rhythms (Foundation)**: Low-frequency pulses designed for heart rate variability (HRV) stabilization.
- **Neural Entrainment (Theta)**: Strictly focused on 7.5Hz Theta waves and 111Hz carrier frequencies to induce relaxation and reduce limbic anxiety.
- **Spectral Grounds (Ambient)**: Abstract textures providing a cognitive "anchor" to prevent mental wandering during cravings.

---

## 🛠 Features

### 1. Therapeutic Protocols
- **ACUTE**: Immediate intervention. Intensifies 7.5Hz Theta entrainment and increases spectral density for rapid anxiety reduction.
- **EXTENDED**: Long-term stabilization. Uses a gradual relaxation curve with evolving deep Theta waves.
- **SLEEP**: Recovery mode. Focuses on low-frequency Delta-Theta boundaries (3.5Hz) and oceanic soundscapes.

### 2. The Control Surface
- **16-Slot Matrix**: Each slot features a **Weight Knob** (Intensity -2.0 to 2.0) and an editable **Prompt Box**.
- **AI Suggestion**: Use the "Magic Wand" icon on any slot to have Gemini 3 Flash suggest a complementary production tag based on the current mix.
- **Visual Entrainment**: A bounded latent visualizer that maps the spectral energy and prompt weights to a shifting geometric core.

### 3. MIDI & Hardware
- **Full CC Mapping**: Click the **MIDI** toggle in the top bar to enable mapping mode.
- **MIDI Learn**: Click "LEARN" on any knob and turn a dial on your physical hardware to link it instantly.

---

## 🔬 Technical Pipeline

### The Generative Layer (`lyria-realtime-exp`)
Unlike standard samplers, this engine performs **Latent Space Interpolation**. It synthesizes a single audio stream that is the mathematical intersection of all 16 prompt descriptions. It processes weighted instructions every 100ms to ensure responsive, organic transitions.

### The Reasoning Layer (`gemini-3-flash-preview`)
- **Telemetry**: Every interaction is logged in the **Master Telemetry** sidebar.
- **Curation**: When using therapeutic protocols or randomizing categories, Gemini orchestrates the specific production tags to ensure musical and clinical coherence.

---

## ⌨️ Accessibility & Controls

- **Keyboard Support**: Navigate knobs with `TAB`. Adjust weights with `Arrow Keys` (Up/Right for increase, Down/Left for decrease). Use `Shift + Arrow` for larger steps.
- **Transport**: Centralized **Play**, **Stop**, **Reset**, and **Silence** buttons in the navigation bar.
- **Telemetry Logs**: Access the full AI parameter payload by toggling the **Log** status in the top bar.

---

*Disclaimer: This is an experimental tool using generative AI models. It is intended for supplemental support and does not replace professional medical advice or treatment for addiction.*