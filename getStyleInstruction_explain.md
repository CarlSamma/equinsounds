# Understanding `getStyleInstruction`

> **Historical / stale.** This describes an earlier `getStyleInstruction` (weight 1.5, pressure descriptions, techno examples). Current code: `utils/LiveMusicHelper.ts` `getStyleInstruction()` at weight 1.8 with Abyssal acoustic text. Trust the code, not this doc.

`getStyleInstruction` is a private method within the `LiveMusicHelper` class. It serves as the **Context Aggregator** and **Prompt Engineer** for the generative audio model.

Its primary function is to translate the current state of the application's UI (knobs, dropdowns, sliders, and buttons) into a single, cohesive natural language paragraph that guides the AI's overall aesthetic and musical behavior.

## How it Works

The method constructs a string dynamically by concatenating several state variables. This string is later sent to the AI model as a high-weighted prompt (Weight: 1.5) to ensure the generation adheres to the global settings.

Here is the breakdown of its components:

### 1. Genre & Vibe Context
```typescript
let base = `GENRE CONTEXT: ${this.currentGenre}. VIBE: ${this.currentMood}. `;
```
It pulls the values selected in the top bar dropdowns (e.g., "Lo-Fi House", "Dusty"). This sets the "Latent Attention" of the model to specific datasets.

### 2. Musical Root Logic
```typescript
if (this.keyScaleActive) {
    base += `ROOT: ${this.currentKey} ${this.currentScale}. `;
} else {
    base += `ROOT: AI DECISION / DRIFTING. `;
}
```
It checks the `keyScaleActive` boolean (toggled by the small LED next to the Key selector).
*   **True**: Forces the model to stay in a specific key (e.g., "F Minor").
*   **False**: Explicitly instructs the model to modulate or drift tonally.

### 3. Harmonic Bias
```typescript
base += `HARMONIC BIAS: ${this.getHarmonicDescription()} (Value: ${this.harmonicVibe.toFixed(2)}). `;
```
It calls a helper method that translates the `harmonicVibe` slider (0.0 to 1.0) into adjectives.
*   **0.0**: "Detuned, Wobbly, Dark"
*   **1.0**: "Bright, Neon, Euphoric"

### 4. Rhythmic & Energy Context
```typescript
base += `TEMPO: ${this.bpm} BPM. `;
base += `ENERGY LEVEL: ${this.getPressureDescription()}. `;
```
*   **Tempo**: Sets the target BPM.
*   **Energy**: Calls `getPressureDescription()`, which translates the "Protocol" buttons (IDLE, LOW, PEAK) into structural instructions (e.g., "Tape hiss only" vs "Distorted kicks").

### 5. The "Psy-Fi" Hard Constraint
```typescript
base += "INSTRUCTION: Synthesize a lo-fi, psychedelic dance track. Emphasize analog tape saturation... Maintain rhythmic stability. ";
```
This is a hardcoded static instruction that forces the model to stay within the specific "App Genre" (Lo-Fi/Psychedelic) regardless of other inputs. It prevents the model from drifting into unrelated genres (like Classical or Jazz) even if the user provides vague prompts.

## Usage in the Pipeline

This method is called inside `setWeightedPrompts`. The resulting string is injected into the prompt list with a high priority:

```typescript
const globalStyle = this.getStyleInstruction();
// Weight 1.5 ensures this instruction overrides weaker individual prompts (usually 0.8)
weightedPrompts.push({ text: `(STYLE_GUIDE) ${globalStyle}`, weight: 1.5 });
```

## Summary Example Output

If the user selects "Acid Techno", "Saturated" vibe, sets the slider to "Peak", and the key to "Off", the function returns:

> "GENRE CONTEXT: Acid Techno. VIBE: Saturated. ROOT: AI DECISION / DRIFTING. HARMONIC BIAS: Warm, Analog, Consonant (Value: 0.7). TEMPO: 128 BPM. ENERGY LEVEL: PEAK: Maximum saturation. Distorted kicks. Chaotic psychedelic energy. INSTRUCTION: Synthesize a lo-fi, psychedelic dance track..."
