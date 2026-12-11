import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, MusicGenerationMode, Scale } from '@google/genai';
import type { LiveMusicGenerationConfig, LiveMusicServerMessage, LiveMusicSession } from '@google/genai';
import { AUDIO_PARAMS } from './utils/Safety.ts';
import { mkdirSync, appendFileSync, readFileSync, existsSync } from 'fs';
import { sanitizeSessionId, eventsToCsv } from './utils/StudyLog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnvFileIfPresent(filePath: string) {
  if (!existsSync(filePath)) return;
  try {
    const content = readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      if (!key || process.env[key] !== undefined) continue;
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
        (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // ignore unreadable local env files
  }
}

loadEnvFileIfPresent(path.join(__dirname, '.env.local'));
loadEnvFileIfPresent(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';
const REASONING_MODEL = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
const OPENROUTER_BASE_URL = (process.env.OPENROUTER_BASE_URL?.trim() || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
const LIVE_MUSIC_MODEL = 'lyria-realtime-exp';

function getOpenRouterApiKey(): string | undefined {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || key === 'PLACEHOLDER_API_KEY' || key === 'your_key_here') return undefined;
  return key;
}

function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'PLACEHOLDER_API_KEY' || key === 'your_key_here') return undefined;
  return key;
}

function createLiveMusicClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const liveAi = createLiveMusicClient();

const STYLE_INSTRUCTIONS: Record<string, string> = {
  'Timber Sanctuary':
    'Slow acoustic composition at a 56 BPM setpoint (generation API receives >=60 BPM with half-time prompting; delivered tempo unmeasured). Warm nylon-string acoustic harp arpeggios layered over soft sustained low cello and viola harmonies with subtle felt-piano chords, pentatonic-prompted. Smooth phrasing, even gentle dynamics, warm room resonance flavour.',
  'Sparse Strings':
    'Ultra-sparse, unhurried nylon-string harp arpeggios and gentle felt-piano chords with generous space between phrases, soft room acoustics, no sudden changes intended.',
  'Warm Interplay':
    'Warm conversational interplay between gentle fingerpicked acoustic harp, mellow sustained viola harmonies, and soft felt-piano chords, pentatonic-prompted.',
  'Low Density':
    'Slow, grounding low cello and viola pedal harmonies beneath quiet, predictable felt-piano voicings and softly damped harp notes with low-frequency warmth and few transients intended.',
  'Timber Twilight':
    'Warm sunset acoustic resonance: rich timber room bloom, delicate nylon harp harmonics, sustained low strings, and unhurried phrasing at the tempo setpoint.',
  'Sustained Bed':
    'Completely even, flat-dynamic sustained cello and viola intervals paired with gentle repeating harp arpeggios.',
};

const ACOUSTIC_SYSTEM_KNOWLEDGE = `You are a master acoustic composer constrained to calm, sparse acoustic timbres for a generative performance studio:
- INSTRUMENTATION: Warm, gentle nylon-string acoustic harp arpeggios, soft sustained low cello harmonies, warm mellow viola layers, subtle felt-piano chords (hammer felt damped), and natural warm room resonance flavour.
- TONALITY & TEMPO: Pentatonic-prompted (C, D, E, G, A) or gentle consonant voicings at a slow tempo setpoint (default 56 BPM; the generation API floors numeric BPM at 60 with half-time prompting). Smooth phrasing with even, gentle dynamics intended.
- EXCLUSIONS TO AVOID (prompt intentions, not guarantees): vocals, singing, humming, percussion, drums, cymbals, shakers, handclaps, sudden volume swells, crescendos, sharp high-frequency transients, harsh plucked attack, distortion, brass, synths, or heavy sub-bass rumble below 60Hz.`;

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

  if (status === 429 && /quota exceeded|free_tier|limit/i.test(message) && /day|daily|credit|insufficient/i.test(message)) {
    message = 'OpenRouter quota or credit limit reached. Check your OpenRouter credits or model selection.';
  } else if (status === 402 || /insufficient credits|more credits/i.test(message)) {
    status = 402;
    message = 'OpenRouter account has insufficient credits. Top up your OpenRouter balance or pick a free/lower-cost OPENROUTER_MODEL.';
  } else if (status === 401 || ((status === 400 || status === 403) && /api[_ ]key|unauthorized|invalid.*key|user not found|permission_denied/i.test(message))) {
    status = status === 400 ? 401 : status;
    message = 'OpenRouter API key is invalid or lacks permission. Check OPENROUTER_API_KEY in .env.';
  }

  return { status, message };
}

function isDailyQuotaError(message: string): boolean {
  return /insufficient credits|more credits|quota exceeded|generate_content_free_tier|please retry in \d+[hm]/i.test(message);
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
  return /UNAVAILABLE|high demand|overloaded|timed out|AbortError|TimeoutError|ECONNRESET|ETIMEDOUT|fetch failed/i.test(message);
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
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('Model returned invalid JSON.');
  }
}

function extractChatContentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('');
  }
  return '';
}

async function requestOpenRouterJson<T>(opts: {
  apiKey: string;
  schemaName: string;
  schema: Record<string, unknown>;
  userPrompt: string;
}): Promise<T> {
  const sendRequest = async (useSchema: boolean) => {
    const body: Record<string, unknown> = {
      model: REASONING_MODEL,
      messages: [
        { role: 'system', content: `${ACOUSTIC_SYSTEM_KNOWLEDGE}\nRespond ONLY with valid JSON.` },
        { role: 'user', content: opts.userPrompt },
      ],
      temperature: 0.7,
    };
    if (useSchema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: {
          name: opts.schemaName,
          strict: true,
          schema: opts.schema,
        },
      };
    }

    const res = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.OPENROUTER_SITE_URL?.trim() || `http://localhost:${PORT}`,
        'X-OpenRouter-Title': process.env.OPENROUTER_APP_NAME?.trim() || 'Abyssal Motion',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    const rawBody = await res.text();
    if (!res.ok) {
      const err = new Error(rawBody || `OpenRouter request failed with status ${res.status}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const payload = JSON.parse(rawBody) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      error?: { code?: number; message?: string };
    };
    if (payload.error) {
      const err = new Error(payload.error.message || 'OpenRouter API error') as Error & { status?: number };
      if (typeof payload.error.code === 'number') err.status = payload.error.code;
      throw err;
    }

    const text = extractChatContentText(payload.choices?.[0]?.message?.content);
    return parseJsonResponse<T>(text);
  };

  try {
    return await sendRequest(true);
  } catch (err: unknown) {
    const { status, message } = extractErrorDetails(err, '');
    if ((status === 400 || status === 422) && /response_format|json_schema|structured/i.test(message)) {
      return await sendRequest(false);
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ---- Tier-4 endpoint hardening ----
  // Optional shared token: if STUDY_TOKEN is set, /api/curate/*, /api/study/* and the
  // WS upgrade require it (header x-study-token / Authorization: Bearer / ?token=).
  // If unset, local-dev behaviour is unchanged but a startup warning is printed.
  const STUDY_TOKEN = process.env.STUDY_TOKEN?.trim() || '';
  if (!STUDY_TOKEN) console.warn('[security] STUDY_TOKEN not set — API/WS endpoints are unauthenticated (local dev only).');
  const tokenOk = (req: { header(n: string): string | undefined; query: Record<string, unknown> }) => {
    if (!STUDY_TOKEN) return true;
    const bearer = req.header('authorization')?.replace(/^Bearer\s+/i, '');
    const tok = req.header('x-study-token') || bearer || (typeof req.query.token === 'string' ? req.query.token : undefined);
    return tok === STUDY_TOKEN;
  };
  const requireToken: express.RequestHandler = (req, res, next) => {
    if (tokenOk(req)) return next();
    res.status(401).json({ error: 'Unauthorized: STUDY_TOKEN required (x-study-token header).' });
  };
  // Sliding-window per-IP rate limiter (no deps).
  const rateBuckets = new Map<string, number[]>();
  const rateLimit = (maxPerMin: number, label: string): express.RequestHandler => (req, res, next) => {
    const key = `${label}:${req.ip ?? 'unknown'}`;
    const now = Date.now();
    const arr = (rateBuckets.get(key) ?? []).filter((t) => now - t < 60_000);
    if (arr.length >= maxPerMin) { res.setHeader('Retry-After', '60'); res.status(429).json({ error: `Rate limit exceeded (${label}).` }); return; }
    arr.push(now);
    rateBuckets.set(key, arr);
    next();
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      timeIso: new Date().toISOString(),
      models: { live: LIVE_MUSIC_MODEL, reasoning: REASONING_MODEL },
      reasoningProvider: 'openrouter',
      openrouterConfigured: !!getOpenRouterApiKey(),
      liveMusicConfigured: !!getGeminiApiKey(),
      vocalizationAllowed: process.env.ALLOW_VOCALIZATION === '1',
      studyAuthEnabled: !!STUDY_TOKEN,
    });
  });
  app.use('/api/curate', requireToken, rateLimit(30, 'curate'));
  app.use('/api/study', requireToken, rateLimit(600, 'study'));

  app.post('/api/curate/prompts', async (req, res) => {
    const openrouterKey = getOpenRouterApiKey();
    if (!openrouterKey) {
      res.status(503).json({ error: 'OPENROUTER_API_KEY is not configured on the server.' });
      return;
    }

    const body = req.body ?? {};
    const category = clampString(body.category, 'Nylon Harp & Acoustic Strings', 100);
    const genre = clampString(body.genre, 'Abyssal Acoustic', 100);
    const mood = clampString(body.mood, 'Serene & Grounding', 100);
    const key = clampString(body.key, 'C', 20);
    const scale = clampString(body.scale, 'Major Pentatonic', 40);
    const rawCount = Number(body.count);
    const count = Number.isInteger(rawCount) && rawCount >= 1 && rawCount <= 6 ? rawCount : 3;

    try {
      const data = await withRetry(() =>
        requestOpenRouterJson<{ tags?: unknown; musicalReasoning?: unknown }>({
          apiKey: openrouterKey,
          schemaName: 'acoustic_prompt_curation',
          schema: {
            type: 'object',
            properties: {
              tags: { type: 'array', items: { type: 'string' } },
              musicalReasoning: { type: 'string' },
            },
            required: ['tags', 'musicalReasoning'],
            additionalProperties: false,
          },
          userPrompt: `Generate ${count} deeply calming, instrumental-only acoustic Lyria prompt tag(s) for category: "${category}".
            CONTEXT: Genre "${genre}", Mood "${mood}", Key "${key} ${scale}", Tempo setpoint 56 BPM (API sent >=60 with half-time prompting).
            REQUIREMENTS: Avoid percussion, drums, vocals, sharp transients, and heavy sub-bass (prompt intentions, not guarantees). Each tag should be 5-12 words describing warm acoustic instruments (nylon harp, cello, viola, felt piano) and gentle room resonance.
            Return JSON with "tags" array (${count} strings) and "musicalReasoning" string.`,
        }),
      );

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
          typeof data.musicalReasoning === 'string' ? data.musicalReasoning.trim() : 'Acoustic refinement',
      });
    } catch (err: unknown) {
      const { status, message } = extractErrorDetails(err, 'Prompt curation failed.');
      console.error('[/api/curate/prompts]', status, message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/curate/arrangement', async (req, res) => {
    const openrouterKey = getOpenRouterApiKey();
    if (!openrouterKey) {
      res.status(503).json({ error: 'OPENROUTER_API_KEY is not configured on the server.' });
      return;
    }

    const body = req.body ?? {};
    const style = clampString(body.style, 'Timber Sanctuary', 60);
    const genre = clampString(body.genre, 'Abyssal Acoustic', 100);
    const mood = clampString(body.mood, 'Serene & Grounding', 100);
    const key = clampString(body.key, 'C', 20);
    const scale = clampString(body.scale, 'Major Pentatonic', 40);
    const bpm = clampNumber(body.bpm, AUDIO_PARAMS.bpm.helperMin, AUDIO_PARAMS.bpm.helperMax) ?? AUDIO_PARAMS.bpm.defaultValue;
    const instruction = STYLE_INSTRUCTIONS[style] || STYLE_INSTRUCTIONS['Timber Sanctuary'];

    try {
      const data = await withRetry(() =>
        requestOpenRouterJson<{
          rhythm?: unknown;
          melodic?: unknown;
          atmosphere?: unknown;
          reasoning?: unknown;
        }>({
          apiKey: openrouterKey,
          schemaName: 'acoustic_arrangement_curation',
          schema: {
            type: 'object',
            properties: {
              rhythm: { type: 'array', items: { type: 'string' } },
              melodic: { type: 'array', items: { type: 'string' } },
              atmosphere: { type: 'string' },
              reasoning: { type: 'string' },
            },
            required: ['rhythm', 'melodic', 'atmosphere', 'reasoning'],
            additionalProperties: false,
          },
          userPrompt: `Generate a cohesive 6-slot instrumental-only acoustic arrangement for a generative performance studio.
            CONTEXT: Genre "${genre}", Mood "${mood}", Key "${key} ${scale}", Tempo ${bpm} BPM.
            SCENE PRESET: ${style}. (${instruction})
            AVOID (prompt intentions, not guarantees): percussion, drums, cymbals, vocals, sudden swells, sharp high-frequency transients, heavy sub-bass rumble.
            
            SLOTS (each 6-14 words describing acoustic timbre, soft dynamics, and natural warm room resonance):
            1. Harp (Warm gentle nylon-string acoustic harp arpeggios)
            2. Cello (Soft sustained low cello harmonies, warm bowed resonance)
            3. Viola (Mellow sustained viola inner voicings, smooth legato)
            4. Felt Piano (Subtle felt-piano chords in C major pentatonic, soft wool hammers)
            5. Room Resonance (Natural warm wooden barn room bloom, gentle acoustic air)
            6. Breath Bed (Predictable unhurried harmonic grounding, completely even dynamics)
            
            Return JSON with "rhythm" (3 strings for slots 1-3), "melodic" (2 strings for slots 4-5), "atmosphere" (1 string for slot 6), and "reasoning".`,
        }),
      );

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
        reasoning: typeof data.reasoning === 'string' ? data.reasoning.trim() : 'Acoustic arrangement',
      });
    } catch (err: unknown) {
      const { status, message } = extractErrorDetails(err, 'Arrangement curation failed.');
      console.error('[/api/curate/arrangement]', status, message);
      res.status(status).json({ error: message });
    }
  });

  // ---- Tier-3 study session persistence (append-only JSONL per session) ----
  // DATA: STUDY_LOG_DIR env or ./data/study-logs (gitignored). No auth yet (Tier 4).
  const STUDY_DIR = process.env.STUDY_LOG_DIR || path.join(__dirname, 'data', 'study-logs');
  try { mkdirSync(STUDY_DIR, { recursive: true }); } catch { /* read-only fs: export endpoints still fail gracefully */ }
  const studyFile = (id: string) => path.join(STUDY_DIR, `${id}.jsonl`);

  app.post('/api/study/sessions', (req, res) => {
    const header = (req.body ?? {}).header;
    const id = sanitizeSessionId(header?.sessionId);
    if (!id || !header) { res.status(400).json({ error: 'Invalid session header/sessionId.' }); return; }
    try {
      appendFileSync(studyFile(id), JSON.stringify({ kind: 'session-header', receivedAtIso: new Date().toISOString(), header }) + '\n', 'utf8');
      res.json({ ok: true, sessionId: id });
    } catch (err) {
      res.status(500).json({ error: `Study log write failed: ${err instanceof Error ? err.message : 'unknown'}` });
    }
  });

  app.post('/api/study/sessions/:id/events', (req, res) => {
    const id = sanitizeSessionId(req.params.id);
    const events = (req.body ?? {}).events;
    if (!id || !Array.isArray(events)) { res.status(400).json({ error: 'Invalid session id or events.' }); return; }
    try {
      const lines = events.map((e) => JSON.stringify({ kind: 'event', receivedAtIso: new Date().toISOString(), event: e })).join('\n') + (events.length ? '\n' : '');
      if (lines) appendFileSync(studyFile(id), lines, 'utf8');
      res.json({ ok: true, appended: events.length });
    } catch (err) {
      res.status(500).json({ error: `Study log write failed: ${err instanceof Error ? err.message : 'unknown'}` });
    }
  });

  app.get('/api/study/sessions/:id/export', (req, res) => {
    const id = sanitizeSessionId(req.params.id);
    if (!id) { res.status(400).json({ error: 'Invalid session id.' }); return; }
    const file = studyFile(id);
    if (!existsSync(file)) { res.status(404).json({ error: 'Session log not found.' }); return; }
    const records = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const header = records.find((r) => r.kind === 'session-header')?.header ?? null;
    const events = records.filter((r) => r.kind === 'event').map((r) => r.event);
    if (req.query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="study-${id}.csv"`);
      res.send(eventsToCsv(events));
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="study-${id}.json"`);
    res.json({ header, events, exportedAtIso: new Date().toISOString() });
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
    if (STUDY_TOKEN && reqUrl.searchParams.get('token') !== STUDY_TOKEN) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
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
          message:
            'GEMINI_API_KEY is not configured on the server (required for live Lyria RealTime audio synthesis; OpenRouter handles prompt curation).',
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
              const bpm = clampNumber(rawCfg.bpm, AUDIO_PARAMS.bpm.apiMin, AUDIO_PARAMS.bpm.apiMax);
              if (bpm !== undefined) cfg.bpm = Math.round(bpm);
              const guidance = clampNumber(rawCfg.guidance, AUDIO_PARAMS.guidance.helperMin, AUDIO_PARAMS.guidance.helperMax);
              if (guidance !== undefined) cfg.guidance = guidance;
              const density = clampNumber(rawCfg.density, AUDIO_PARAMS.density.helperMin, AUDIO_PARAMS.density.helperMax);
              if (density !== undefined) cfg.density = density;
              const brightness = clampNumber(rawCfg.brightness, AUDIO_PARAMS.brightness.helperMin, AUDIO_PARAMS.brightness.helperMax);
              if (brightness !== undefined) cfg.brightness = brightness;
              const temperature = clampNumber(rawCfg.temperature, AUDIO_PARAMS.temperature.helperMin, AUDIO_PARAMS.temperature.helperMax);
              if (temperature !== undefined) cfg.temperature = temperature;
              if (typeof rawCfg.scale === 'string' && Object.values(Scale).includes(rawCfg.scale as Scale)) {
                cfg.scale = rawCfg.scale as Scale;
              }
              if (
                typeof rawCfg.musicGenerationMode === 'string' &&
                Object.values(MusicGenerationMode).includes(rawCfg.musicGenerationMode as MusicGenerationMode)
              ) {
                // Tier-1 guard integrity (server boundary): vocalization generation is
                // disabled unless explicitly opted in via ALLOW_VOCALIZATION=1.
                // (Percussion mute remains an explicit Studio toggle, honestly labelled.)
                const requested = rawCfg.musicGenerationMode as MusicGenerationMode;
                cfg.musicGenerationMode =
                  requested === MusicGenerationMode.VOCALIZATION && process.env.ALLOW_VOCALIZATION !== '1'
                    ? MusicGenerationMode.QUALITY
                    : requested;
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
