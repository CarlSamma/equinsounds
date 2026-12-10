# 🚀 Latent Loop: Senior Engineer's Setup Guide

> **Historical.** Predecessor “Latent Loop” guide: microphone/camera/visual features described here no longer exist, and its client-side API-key instructions must not be followed (current design keeps `GEMINI_API_KEY` server-side in `server.ts`). See `README.md`.

This guide details how to take this project from code snippets to a fully functional, real-time generative music station on your local machine.

## 🛠 Prerequisites

1.  **Node.js**: LTS version (v18+ recommended).
2.  **IDE**: VS Code or any modern editor with TypeScript support.
3.  **Gemini API Key**: Obtain one from the [Google AI Studio](https://aistudio.google.com/). 
    *Note: Ensure your key has access to the `lyria-realtime-exp` model.*

## 📂 Project Structure

Reconstruct the project in your local directory exactly as follows:

```text
latent-loop/
├── components/           # All .ts component files
├── utils/                # All .ts utility files
├── index.html            # Main entry
├── index.tsx             # Logic entry
├── index.css             # Styles
├── types.ts              # Shared interfaces
├── package.json          # Dependency manifest
└── vite.config.ts        # Bundler configuration
```

## ⚡️ Step-by-Step Installation

### 1. Initialize the project
Create your folder and paste the files into their respective locations.

### 2. Create `package.json`
Run `npm init -y` or paste the following to handle the `JSX` transpilation and the `@google/genai` dependency:

```json
{
  "name": "latent-loop",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@google/genai": "^1.0.0",
    "lit": "^3.3.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vite": "^5.0.0"
  }
}
```

### 3. Create `vite.config.ts`
Since the code relies on `process.env.API_KEY`, we use Vite's `define` feature to inject your key into the client-side bundle safely during development.

```typescript
import { defineConfig } from 'vite';

export default defineConfig({
  define: {
    'process.env.API_KEY': JSON.stringify(process.env.API_KEY),
  },
});
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Launch with your API Key
Run the development server while passing your API key as an environment variable:

```bash
# MacOS / Linux
API_KEY=your_key_here npm run dev

# Windows (PowerShell)
$env:API_KEY="your_key_here"; npm run dev
```

## 🎹 Operational Notes

1.  **Browser Permissions**: The app will request access to the **Microphone** to capture audio snippets for the "Magic Suggest" and "Latent Capture" features. You must grant this for the AI feedback loop to function.
2.  **Audio Context**: Most browsers block audio by default. Click the **Play** button in the transport bar to trigger the `AudioContext` resume.
3.  **Latent Loop ID Usage**: 
    *   Every 15 seconds, a new ID appears in the **Latent Recall** dock (e.g., `L-0xAF3`).
    *   Click an active ID to inject that specific "latent state" back into the model's generation loop.
4.  **MIDI Hardware**: Connect any class-compliant MIDI controller, click the **MIDI** button in the UI, select your device, and click **LEARN** on any knob to map hardware dials to generative parameters.

## 🩺 Troubleshooting

- **No Sound?**: Check the browser console. If you see 403 errors, your API Key likely does not have permissions for the `lyria-realtime-exp` model.
- **Latency**: If audio stutters, try closing high-CPU background tasks. Generative AI music is computationally intensive.
- **Visuals on Top**: The "Neural Latent Web" is rendered with `z-index: 200`. If it obscures the UI too much, you can adjust the `mix-blend-mode` or `opacity` in `BackgroundVisuals.ts`.