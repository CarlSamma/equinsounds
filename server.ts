import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, MusicGenerationMode, Scale, ThinkingLevel, Type } from '@google/genai';
import type { LiveMusicGenerationConfig, LiveMusicServerMessage, LiveMusicSession } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REASONING_MODEL = 'gemini-4-hydrogen';
const LIVE_MUSIC_MODEL = 'lyria-realtime-exp';

function getApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'PLACEHOLDER_API_KEY') return undefined;
  return key;
}

function createClients() {
  const apiKey = getApiKey();
  if (!apiKey) return { ai: null, liveAi: null };

  const httpOptions = {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  };

  const ai = new GoogleGenAI({ apiKey, httpOptions });
  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions,
  });

  return { ai, liveAi };
}

const { ai, liveAi } = createClients();

const STYLE_INSTRUCTIONS: Record<string, string> = {
  'Equine Barn Sanctuary':
    'Deeply calming, slow acoustic composition at 56 BPM designed for equine wellness and barn relaxation. Warm nylon-string acoustic harp arpeggios layered over soft sustained low cello and viola harmonies with subtle felt-piano chords in C major pentatonic. Smooth predictable phrasing, completely even gentle dynamics, natural warm wooden room resonance.',
  'Stall Settling':
    'Ultra-sparse, unhurried nylon-string harp arpeggios and gentle felt-piano chords with generous space between phrases, soft warm wooden barn acoustics, zero sudden changes.',
  'Grooming & Bonding':
    'Warm conversational interplay between gentle fingerpicked acoustic harp, mellow sustained viola harmonies, and soft felt-piano chords in C major pentatonic.',
  'Deep Parasympathetic Rest':
    'Slow, grounding low cello and viola pedal harmonies beneath quiet, predictable felt-piano voicings and softly damped harp notes with low-frequency warmth and zero transients.',
  'Twilight Pasture':
    'Warm sunset acoustic resonance: rich timber room bloom, delicate nylon harp harmonics, sustained low strings, and unhurried 56 BPM breathing cadence.',
  'Equine Bodywork':
    'Completely even, flat-dynamic sustained cello and viola intervals paired with gentle repeating harp arpeggios for steady myofascial and parasympathetic relaxation.',
};

const EQUINE_WELLNESS_SYSTEM_KNOWLEDGE = `You are a master acoustic composer and sound therapist specializing in equine wellness, barn acoustics, and parasympathetic nervous-system regulation:
- INSTRUMENTATION: Warm, gentle nylon-string acoustic harp arpeggios, soft sustained low cello harmonies, warm mellow viola layers, subtle felt-piano chords (hammer felt damped), and natural warm wooden barn room resonance.
- TONALITY & TEMPO: Grounded in C major pentatonic (C, D, E, G, A) or gentle consonant major/pentatonic voicings at a deeply unhurried 56 BPM. Smooth, predictable phrasing with completely even, gentle dynamics.
- STRICT SAFETY EXCLUSIONS (NEVER suggest): vocals, singing, humming, percussion, drums, cymbals, shakers, handclaps, sudden volume swells, crescendos, sharp high-frequency transients, harsh plucked attack, distortion, brass, synths, or heavy sub-bass rumble below 60Hz.`;

function clampString(val: unknown, fallback: string, maxLen = 200): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || Number.isNaN(val)) return undefined;
  return Math.max(min, Math.min(max, val));
}

function extractErrorDetails(err: unknown, fallbackMessage: string): { status: number; message: string } {
  const e = err as { status?: number; code?: number; statusCode?: number; message?: string };
  let status =
    typeof e?.status === 'number' && e.status >= 400 && e.status < 600
      ? e.status
      : typeof e?.code === 'number' && e.code >= 400 && e.code < 600
        ? e.code
        : typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode < 600
          ? e.statusCode
          : 500;

  let message = err instanceof Error && err.message ? err.message.trim() : fallbackMessage;

  if (message.startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number' && parsed.error.code >= 400 && parsed.error.code < 600) {
          status = parsed.error.code;
        } else if (parsed.error.status === 'UNAVAILABLE') {
          status = 503;
        } else if (parsed.error.status === 'RESOURCE_EXHAUSTED') {
          status = 429;
        }
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          message = parsed.error.message.trim();
        }
      } else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        message = parsed.message.trim();
      }
    } catch {
      // keep raw message
    }
  }

  if (status === 429 && /quota exceeded|free_tier/i.test(message)) {
    message =
      'Daily free-tier Gemini API quota exceeded. Select a billing-enabled API key in Settings > Secrets or retry later.';
  } else if ((status === 400 || status === 403) && /api[_ ]key|permission_denied/i.test(message)) {
    message = 'Gemini API key is invalid or lacks permission. Check your key in Settings > Secrets.';
  }

  return { status, message };
}

function isDailyQuotaError(message: string): boolean {
  return /quota exceeded|free_tier|generate_content_free_tier|please retry in \d+[hm]/i.test(message);
}

function isRetryableError(err: unknown): boolean {
  const rawMessage = err instanceof Error ? err.message : '';
  if (isDailyQuotaError(rawMessage)) {
    return false;
  }
  const { status, message } = extractErrorDetails(err, '');
  if (isDailyQuotaError(message)) {
    return false;
  }
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return /UNAVAILABLE|high demand|overloaded|timed out|ECONNRESET|ETIMEDOUT|fetch failed/i.test(message);
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 4, baseDelayMs = 600): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !isRetryableError(err)) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('Model returned an empty response.');
  }
  return JSON.parse(cleaned) as T;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/curate/prompts', async (req, res) => {
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const body = req.body ?? {};
    const category = clampString(body.category, 'Nylon Harp & Acoustic Strings', 100);
    const genre = clampString(body.genre, 'Equine Wellness Acoustic', 100);
    const mood = clampString(body.mood, 'Serene & Grounding', 100);
    const key = clampString(body.key, 'C', 20);
    const scale = clampString(body.scale, 'Major Pentatonic', 40);
    const rawCount = Number(body.count);
    const count = Number.isInteger(rawCount) && rawCount >= 1 && rawCount <= 6 ? rawCount : 3;

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: REASONING_MODEL,
          contents: `Generate ${count} deeply calming, instrumental-only acoustic Lyria prompt tag(s) for category: "${category}".
            CONTEXT: Genre "${genre}", Mood "${mood}", Key "${key} ${scale}", Slow Tempo 56 BPM.
            REQUIREMENTS: Strictly no percussion, no drums, no vocals, no sharp transients, no heavy sub-bass rumble. Each tag should be 5-12 words describing warm acoustic instruments (nylon harp, cello, viola, felt piano) and gentle room resonance tailored for equine parasympathetic rest.
            Return JSON with "tags" array (${count} strings) and "musicalReasoning" string.`,
          config: {
            systemInstruction: EQUINE_WELLNESS_SYSTEM_KNOWLEDGE,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                musicalReasoning: { type: Type.STRING },
              },
              required: ['tags', 'musicalReasoning'],
            },
          },
        }),
      );

      const data = parseJsonResponse<{ tags?: unknown; musicalReasoning?: unknown }>(response.text);
      const validTags = Array.isArray(data.tags)
        ? data.tags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim())
        : [];
      if (validTags.length === 0) {
        throw new Error('Model did not return any acoustic prompt tags.');
      }

      const normalizedTags = Array.from({ length: count }, (_, i) => validTags[i % validTags.length]);
      res.json({
        tags: normalizedTags,
        musicalReasoning:
          typeof data.musicalReasoning === 'string' ? data.musicalReasoning.trim() : 'Equine acoustic refinement',
      });
    } catch (err: unknown) {
      const { status, message } = extractErrorDetails(err, 'Prompt curation failed.');
      console.error('[/api/curate/prompts]', status, message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/curate/arrangement', async (req, res) => {
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const body = req.body ?? {};
    const style = clampString(body.style, 'Equine Barn Sanctuary', 60);
    const genre = clampString(body.genre, 'Equine Wellness Acoustic', 100);
    const mood = clampString(body.mood, 'Serene & Grounding', 100);
    const key = clampString(body.key, 'C', 20);
    const scale = clampString(body.scale, 'Major Pentatonic', 40);
    const bpm = clampNumber(body.bpm, 40, 120) ?? 56;
    const instruction = STYLE_INSTRUCTIONS[style] || STYLE_INSTRUCTIONS['Equine Barn Sanctuary'];

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: REASONING_MODEL,
          contents: `Generate a cohesive 6-slot instrumental-only acoustic arrangement for equine wellness and barn relaxation.
            CONTEXT: Genre "${genre}", Mood "${mood}", Key "${key} ${scale}", Tempo ${bpm} BPM.
            SCENE PRESET: ${style}. (${instruction})
            STRICT RULE: Zero percussion, zero drums, zero cymbals, zero vocals, zero sudden swells, zero sharp high-frequency transients, zero heavy sub-bass rumble.
            
            SLOTS (each 6-14 words describing acoustic timbre, soft dynamics, and natural warm room resonance):
            1. Harp (Warm gentle nylon-string acoustic harp arpeggios)
            2. Cello (Soft sustained low cello harmonies, warm bowed resonance)
            3. Viola (Mellow sustained viola inner voicings, smooth legato)
            4. Felt Piano (Subtle felt-piano chords in C major pentatonic, soft wool hammers)
            5. Room Resonance (Natural warm wooden barn room bloom, gentle acoustic air)
            6. Breath Bed (Predictable unhurried harmonic grounding, completely even dynamics)
            
            Return JSON with "rhythm" (3 strings for slots 1-3), "melodic" (2 strings for slots 4-5), "atmosphere" (1 string for slot 6), and "reasoning".`,
          config: {
            systemInstruction: EQUINE_WELLNESS_SYSTEM_KNOWLEDGE,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                rhythm: { type: Type.ARRAY, items: { type: Type.STRING } },
                melodic: { type: Type.ARRAY, items: { type: Type.STRING } },
                atmosphere: { type: Type.STRING },
                reasoning: { type: Type.STRING },
              },
              required: ['rhythm', 'melodic', 'atmosphere', 'reasoning'],
            },
          },
        }),
      );

      const data = parseJsonResponse<{
        rhythm?: unknown;
        melodic?: unknown;
        atmosphere?: unknown;
        reasoning?: unknown;
      }>(response.text);

      const rhythm = Array.isArray(data.rhythm)
        ? data.rhythm.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
        : [];
      const melodic = Array.isArray(data.melodic)
        ? data.melodic.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
        : [];
      const atmosphere = typeof data.atmosphere === 'string' ? data.atmosphere.trim() : '';

      if (rhythm.length === 0 && melodic.length === 0 && !atmosphere) {
        throw new Error('Model returned an incomplete acoustic arrangement.');
      }

      res.json({
        rhythm,
        melodic,
        atmosphere,
        reasoning: typeof data.reasoning === 'string' ? data.reasoning.trim() : 'Equine wellness arrangement',
      });
    } catch (err: unknown) {
      const { status, message } = extractErrorDetails(err, 'Arrangement curation failed.');
      console.error('[/api/curate/arrangement]', status, message);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', 'http://localhost');
    if (reqUrl.pathname === '/ws/live-music') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket) => {
    if (!liveAi) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          message: 'GEMINI_API_KEY is not configured on the server.',
        }),
      );
      clientWs.close();
      return;
    }

    let session: LiveMusicSession | null = null;
    let clientClosed = false;
    const queuedCommands: string[] = [];

    const sendToClient = (payload: unknown) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const handleClientCommand = async (raw: string) => {
      if (!session || clientClosed) return;
      let msg: {
        type?: string;
        weightedPrompts?: Array<{ text: string; weight: number }>;
        musicGenerationConfig?: Record<string, unknown>;
        resetAfterConfig?: boolean;
        inputs?: Array<{ mimeType: string; data: string }>;
      };
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }

      try {
        switch (msg.type) {
          case 'setWeightedPrompts': {
            if (Array.isArray(msg.weightedPrompts) && msg.weightedPrompts.length > 0) {
              const sanitized = msg.weightedPrompts
                .filter((p) => p && typeof p.text === 'string' && typeof p.weight === 'number' && p.weight > 0)
                .map((p) => ({
                  text: p.text.slice(0, 2000),
                  weight: p.weight,
                }));
              if (sanitized.length > 0) {
                await session.setWeightedPrompts({ weightedPrompts: sanitized });
              }
            }
            break;
          }
          case 'setMusicGenerationConfig': {
            const rawCfg = msg.musicGenerationConfig;
            if (rawCfg && typeof rawCfg === 'object') {
              const cfg: LiveMusicGenerationConfig = {};
              const bpm = clampNumber(rawCfg.bpm, 60, 200);
              if (bpm !== undefined) cfg.bpm = Math.round(bpm);
              const guidance = clampNumber(rawCfg.guidance, 0, 6);
              if (guidance !== undefined) cfg.guidance = guidance;
              const density = clampNumber(rawCfg.density, 0, 1);
              if (density !== undefined) cfg.density = density;
              const brightness = clampNumber(rawCfg.brightness, 0, 1);
              if (brightness !== undefined) cfg.brightness = brightness;
              const temperature = clampNumber(rawCfg.temperature, 0, 3);
              if (temperature !== undefined) cfg.temperature = temperature;
              if (typeof rawCfg.scale === 'string' && Object.values(Scale).includes(rawCfg.scale as Scale)) {
                cfg.scale = rawCfg.scale as Scale;
              }
              if (
                typeof rawCfg.musicGenerationMode === 'string' &&
                Object.values(MusicGenerationMode).includes(rawCfg.musicGenerationMode as MusicGenerationMode)
              ) {
                cfg.musicGenerationMode = rawCfg.musicGenerationMode as MusicGenerationMode;
              }
              if (typeof rawCfg.muteBass === 'boolean') cfg.muteBass = rawCfg.muteBass;
              if (typeof rawCfg.muteDrums === 'boolean') cfg.muteDrums = rawCfg.muteDrums;
              if (typeof rawCfg.onlyBassAndDrums === 'boolean') cfg.onlyBassAndDrums = rawCfg.onlyBassAndDrums;

              await session.setMusicGenerationConfig({ musicGenerationConfig: cfg });
              if (msg.resetAfterConfig) {
                session.resetContext();
              }
            }
            break;
          }
          case 'play':
            session.play();
            break;
          case 'pause':
            session.pause();
            break;
          case 'stop':
            session.stop();
            break;
          case 'resetContext':
            session.resetContext();
            break;
          case 'sendRealtimeInput': {
            const sessionAny = session as unknown as {
              sendRealtimeInput?: (inputs: Array<{ mimeType: string; data: string }>) => Promise<void>;
            };
            if (typeof sessionAny.sendRealtimeInput === 'function' && Array.isArray(msg.inputs)) {
              await sessionAny.sendRealtimeInput(msg.inputs);
            }
            break;
          }
          default:
            break;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Live Music command error.';
        sendToClient({ type: 'error', message });
      }
    };

    clientWs.on('message', (data) => {
      const raw = data.toString();
      if (!session) {
        queuedCommands.push(raw);
      } else {
        void handleClientCommand(raw);
      }
    });

    clientWs.on('close', () => {
      clientClosed = true;
      if (session) {
        try {
          session.stop();
        } catch {
          // ignore
        }
        try {
          session.close();
        } catch {
          // ignore
        }
        session = null;
      }
    });

    try {
      const connectedSession = await liveAi.live.music.connect({
        model: LIVE_MUSIC_MODEL,
        callbacks: {
          onmessage: (message: LiveMusicServerMessage) => {
            if (clientClosed) return;
            if (message.setupComplete) {
              sendToClient({ type: 'setupComplete', setupComplete: message.setupComplete });
            }
            if (message.filteredPrompt) {
              sendToClient({ type: 'filteredPrompt', filteredPrompt: message.filteredPrompt });
            }
            if (message.serverContent?.audioChunks && message.serverContent.audioChunks.length > 0) {
              sendToClient({
                type: 'audioChunks',
                audioChunks: message.serverContent.audioChunks,
              });
            }
          },
          onerror: (err: unknown) => {
            if (clientClosed) return;
            const errObj = err as { message?: string; error?: { message?: string } };
            const message = errObj?.message || errObj?.error?.message || 'Live Music session error.';
            sendToClient({ type: 'error', message });
          },
          onclose: () => {
            if (clientClosed) return;
            sendToClient({ type: 'close' });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      if (clientClosed) {
        try {
          connectedSession.close();
        } catch {
          // ignore
        }
        return;
      }

      session = connectedSession;
      sendToClient({ type: 'ready' });

      while (queuedCommands.length > 0) {
        const nextCmd = queuedCommands.shift();
        if (nextCmd) {
          await handleClientCommand(nextCmd);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to connect to Live Music.';
      sendToClient({ type: 'error', message });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
