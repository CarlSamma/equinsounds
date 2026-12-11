/**
 * @fileoverview Abyssal Motion — Generative Acoustic & MIDI Studio (performance instrument; equine effects unevaluated)
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PlaybackState, Prompt, LatentSeed, LyriaGenerationMode } from './types';
import { PromptDjMidi } from './components/PromptDjMidi';
import { ToastMessage } from './components/ToastMessage';
import { LiveMusicHelper } from './utils/LiveMusicHelper';
import { AudioAnalyser } from './utils/AudioAnalyser';
import { logService } from './utils/LogService';
import { CALIBRATION_STORAGE_KEY, CALIBRATION_TONE, EQ_UI_DEFAULTS } from './utils/Safety';
import { encodeWavPcm16, sha256Hex, buildManifest, downloadBytes } from './utils/Frozen';
import { StudySessionLogger, summarizeSlmText } from './utils/StudyLog';
import type { CalibrationRecord } from './utils/Safety';

const model = 'lyria-realtime-exp';
let reasoningModel = 'google/gemini-3.8-flash';

let activeCrossfadeTimer: ReturnType<typeof setInterval> | null = null;

function main() {
  void fetch('/api/health')
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (info?.models?.reasoning && typeof info.models.reasoning === 'string') {
        reasoningModel = info.models.reasoning;
      }
    })
    .catch(() => { /* ignore offline health check */ });
  const initialPrompts = buildInitialPrompts();
  const pdjMidi = new PromptDjMidi() as any;
  pdjMidi.prompts = initialPrompts;
  pdjMidi.bpm = 56;

  document.body.appendChild(pdjMidi as HTMLElement);

  const toastMessage = new ToastMessage() as any;
  document.body.appendChild(toastMessage as HTMLElement);

  const liveMusicHelper = new LiveMusicHelper(model);
  liveMusicHelper.setWeightedPrompts(initialPrompts);
  pdjMidi.setScaleEnumLabel(liveMusicHelper.resolveScaleEnum());

  liveMusicHelper.addEventListener('session-error', (e: Event) => {
    const message = (e as CustomEvent<string>).detail;
    if (message) toastMessage.show(message);
  });

  pdjMidi.addEventListener('studio-notice', (e: Event) => {
    const message = (e as CustomEvent<string>).detail;
    if (message) toastMessage.show(message);
  });

  // Tier-1 metering: post-DSP tap (after compressor + per-chunk lookahead limiter + master gain).
  const audioAnalyser = new AudioAnalyser(liveMusicHelper.audioContext, liveMusicHelper.postDspAnalyser);
  liveMusicHelper.extraDestination = null; // no pre-DSP tap

  // Tier-3 study logger: POSTs header/events to /api/study/* (server JSONL);
  // on transport failure, queues in localStorage (cap 500) for later inspection.
  let currentStudyId: string | null = null;
  const studyLogger = new StudySessionLogger(async (kind, payload) => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try { const t = localStorage.getItem('abyssal_study_token_v1'); if (t) headers['x-study-token'] = t; } catch { /* ignore */ }
      if (kind === 'header') {
        currentStudyId = (payload as { sessionId: string }).sessionId;
        await fetch('/api/study/sessions', { method: 'POST', headers, body: JSON.stringify({ header: payload }) });
      } else if (currentStudyId) {
        await fetch(`/api/study/sessions/${currentStudyId}/events`, { method: 'POST', headers, body: JSON.stringify({ events: payload }) });
      }
    } catch {
      try {
        const key = 'abyssal_study_pending_v1';
        const q = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown[];
        q.push({ kind, payload, queuedAtIso: new Date().toISOString() });
        localStorage.setItem(key, JSON.stringify(q.slice(-500)));
      } catch { /* ignore storage failures */ }
    }
  });
  const sessionLog = (type: string, data: Record<string, unknown> = {}) => { if (studyLogger.active) studyLogger.log(type, data); };

  // Tier-1 master volume (persisted) + calibration reference (persisted, record-only).
  const MASTER_VOLUME_KEY = 'abyssal_master_volume_v1';
  const savedVolume = Number(localStorage.getItem(MASTER_VOLUME_KEY));
  if (Number.isFinite(savedVolume) && savedVolume > 0 && savedVolume <= 1) {
    liveMusicHelper.setMasterVolume(savedVolume);
    pdjMidi.masterVolume = savedVolume;
  }
  const applyCalibrationLabel = () => {
    try {
      const raw = localStorage.getItem(CALIBRATION_STORAGE_KEY);
      if (raw) {
        const rec = JSON.parse(raw) as CalibrationRecord;
        pdjMidi.calibrationLabel = `Calibrated ref: ${rec.measuredSplAt1m} dB @1m (${rec.deviceLabel}, ${rec.recordedAtIso.slice(0, 10)})`;
        return;
      }
    } catch { /* ignore corrupt record */ }
    pdjMidi.calibrationLabel = 'Level UNCALIBRATED — set master volume modestly; calibrate with SLM (see guide)';
  };
  applyCalibrationLabel();

  pdjMidi.addEventListener('master-volume-changed', (e: Event) => {
    const v = (e as CustomEvent<number>).detail;
    liveMusicHelper.setMasterVolume(v);
    try { localStorage.setItem(MASTER_VOLUME_KEY, String(v)); } catch { /* ignore */ }
    logService.addLog(reasoningModel, 'GENERATIVE', 'Master Volume', `set to ${Math.round(v * 100)}% (digital gain only, not SPL)`);
  });

  // Calibration flow: play 1 kHz reference tone at known digital level through the
  // full chain, operator measures SPL at 1 m with a meter, value is recorded.
  // No gain offset is applied automatically (no target SPL has been set by a vet).
  pdjMidi.addEventListener('calibration-tone', () => {
    liveMusicHelper.triggerPentatonicNote(CALIBRATION_TONE.freqHz, 'harp');
    toastMessage.show(`Calibration tone ${CALIBRATION_TONE.freqHz} Hz playing — measure SPL at 1 m, then use Calibrate.`);
  });
  pdjMidi.addEventListener('calibration-record', () => {
    const input = window.prompt('Measured SPL at 1 m (dB, as read on your meter) for the calibration tone:', '');
    if (input === null) return;
    const measured = Number(input);
    if (!Number.isFinite(measured) || measured < 0 || measured > 140) { toastMessage.show('Invalid SPL value — nothing saved.'); return; }
    const rec: CalibrationRecord = {
      deviceLabel: 'phone (WP2 target — verify device)',
      measuredSplAt1m: measured,
      distanceM: 1,
      toneDbFs: CALIBRATION_TONE.dbFs,
      recordedAtIso: new Date().toISOString(),
    };
    try { localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(rec)); } catch { /* ignore */ }
    applyCalibrationLabel();
    logService.addLog(reasoningModel, 'GENERATIVE', 'Calibration Reference', `${measured} dB @1m recorded (reference only; no automatic gain applied)`);
    toastMessage.show('Calibration reference saved. No automatic gain change was applied.');
  });

  pdjMidi.addEventListener('eq-change', (e: CustomEvent) => {
    const { band, value } = e.detail;
    if (band === 'high') {
      liveMusicHelper.setFilterCutoff(value);
    } else if (band === 'low') {
      liveMusicHelper.setEqLow(value);
    } else if (band === 'mid') {
      liveMusicHelper.setEqMid(value);
    }
  });

  // Tier-1 boot-state sync: dispatch EQ UI defaults to the helper so displayed == actual
  // from the first frame (previously EQ faders were never dispatched on load).
  // NOTE arbitration: EQ "high" and the Transient Soft knob drive the SAME master LPF;
  // last writer wins (documented in UI). Boot equates them at 5000 Hz.
  liveMusicHelper.setEqLow(EQ_UI_DEFAULTS.low);
  liveMusicHelper.setEqMid(EQ_UI_DEFAULTS.mid);
  liveMusicHelper.setFilterCutoff(EQ_UI_DEFAULTS.high);

  pdjMidi.addEventListener('conditioning-dsp-changed', (e: CustomEvent<{ param: string; value: number }>) => {
    const { param, value } = e.detail;
    switch (param) {
      case 'subRumbleCutHz':
        liveMusicHelper.setSubRumbleCut(value);
        break;
      case 'transientSoftenerHz':
        liveMusicHelper.setTransientSoftener(value);
        break;
      case 'dynamicEvenness':
        liveMusicHelper.setDynamicEvenness(value);
        break;
      case 'roomResonance':
        liveMusicHelper.setRoomResonance(value);
        break;
    }
  });

  pdjMidi.addEventListener('audition-note', (e: CustomEvent<{ freq: number; timbre: 'harp' | 'felt' }>) => {
    const { freq, timbre } = e.detail;
    liveMusicHelper.triggerPentatonicNote(freq, timbre);
  });

  pdjMidi.addEventListener('pentatonic-voicing', (e: CustomEvent<{ name: string; promptHint: string }>) => {
    const { name, promptHint } = e.detail;
    liveMusicHelper.setPentatonicFocus(`C Major Pentatonic — ${name} (${promptHint})`);
    toastMessage.show(`Harmonic voicing steered: ${name}`);
  });

  liveMusicHelper.addEventListener('latent-update', (e: Event) => {
    const seed = (e as CustomEvent<LatentSeed>).detail;
    pdjMidi.pushSeed(seed);
  });

  pdjMidi.addEventListener('audio-seed-injected', (e: CustomEvent) => {
    if (studyLogger.active) {
      studyLogger.log('deviation', { kind: 'seed-injection-blocked-during-study' });
      toastMessage.show('Seed injection disabled during an active study session (deviation logged).');
      return;
    }
    liveMusicHelper.injectAudioSeed(e.detail);
    toastMessage.show('Seed Injected: Model grounded to previous musical state.');
  });

  pdjMidi.addEventListener('active-seeds-updated', (e: CustomEvent) => {
    const seeds = e.detail;
    if (studyLogger.active) {
      studyLogger.log('deviation', { kind: 'active-seeds-blocked-during-study', seedCount: Array.isArray(seeds) ? seeds.length : null });
      toastMessage.show('Active seeds disabled during an active study session (deviation logged).');
      return;
    }
    liveMusicHelper.syncActiveSeeds(seeds);
    toastMessage.show(`Active Loop Updated: ${seeds.length} seeds grounded.`);
  });

  pdjMidi.addEventListener('reset-engine', async () => {
    toastMessage.show('Resetting Acoustic Engine...');
    await liveMusicHelper.restart();
    toastMessage.show('Engine Ready.');
  });

  // Tier-4: removed orphan listeners (genre/key/scale/key-scale-active) — no UI emitters
  // exist for them (verified by grep); helper setters remain available as API surface.
  pdjMidi.addEventListener('mood-changed', (e: Event) => {
    const mood = (e as CustomEvent<string>).detail;
    liveMusicHelper.setMood(mood);
  });

  pdjMidi.addEventListener('harmonic-vibe-changed', (e: Event) => {
    const val = (e as CustomEvent<number>).detail;
    liveMusicHelper.setHarmonicVibe(val);
  });

  pdjMidi.addEventListener('velvet-changed', (e: Event) => {
    const val = (e as CustomEvent<number>).detail;
    liveMusicHelper.setVelvetValue(val);
  });

  pdjMidi.addEventListener('bpm-changed', (e: Event) => {
    const bpm = (e as CustomEvent<number>).detail;
    liveMusicHelper.setBpm(bpm);
  });

  pdjMidi.addEventListener('lyria-config-changed', (e: Event) => {
    const { param, value } = (e as CustomEvent<{ param: string; value: unknown }>).detail;
    switch (param) {
      case 'density':
        liveMusicHelper.setDensity(Number(value));
        break;
      case 'brightness':
        liveMusicHelper.setBrightness(Number(value));
        break;
      case 'guidance':
        liveMusicHelper.setGuidance(Number(value));
        break;
      case 'temperature':
        liveMusicHelper.setTemperature(Number(value));
        break;
      // Tier-4: musicGenerationMode/muteBass cases removed — no UI emitter dispatches them.
      case 'muteDrums':
        liveMusicHelper.setMuteDrums(Boolean(value));
        break;
      case 'negativeFilterEnabled':
        liveMusicHelper.setNegativeFilterEnabled(Boolean(value));
        break;
    }
  });

  pdjMidi.addEventListener('protocol-changed', (e: Event) => {
    const scene = (e as CustomEvent<string | null>).detail;
    liveMusicHelper.setProtocol(scene);

    // Stem weights: [Harp, Cello, Viola, Felt Piano, Room Resonance, Harmonic Bed]
    if (scene === 'Sparse Strings') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.95, 0.75, 0.65, 0.85, 0.7, 0.7]);
    else if (scene === 'Warm Interplay') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [1.0, 0.85, 0.85, 0.9, 0.6, 0.65]);
    else if (scene === 'Low Density') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.65, 1.0, 0.9, 0.65, 0.75, 0.95]);
    else if (scene === 'Timber Twilight') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.85, 0.9, 0.75, 0.8, 0.95, 0.8]);
    else if (scene === 'Sustained Bed') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.8, 0.95, 0.85, 0.75, 0.7, 0.9]);
  });

  const formatErrorMessage = (err: unknown, fallback: string): string => {
    let raw = err instanceof Error && err.message ? err.message.trim() : fallback;
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
        if (typeof parsed.error === 'string' && parsed.error.trim()) raw = parsed.error.trim();
        else if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
          raw = parsed.error.message.trim();
        } else if (typeof parsed.message === 'string' && parsed.message.trim()) {
          raw = parsed.message.trim();
        }
      } catch {
        // keep original string
      }
    }
    return raw.length > 140 ? `${raw.slice(0, 137)}...` : raw;
  };

  const curatePromptsWithAI = async (category: string, indices: number[]) => {
    if (studyLogger.active) {
      studyLogger.log('deviation', { kind: 'curation-blocked-during-study', category, indices });
      toastMessage.show('AI curation disabled during an active study session (deviation logged).');
      return;
    }
    const config = liveMusicHelper.getCurrentConfig();
    logService.addLog(reasoningModel, 'REASONING', 'Acoustic Curation Initiated', { category, indices, genre: config.genre });

    try {
      const res = await fetch('/api/curate/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          count: indices.length,
          genre: config.genre,
          mood: config.mood,
          key: config.key,
          scale: 'Major Pentatonic',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' && data.error ? data.error : `Curation failed (${res.status})`);
      }

      const tags: string[] = Array.isArray(data.tags)
        ? data.tags.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0).map((t: string) => t.trim())
        : [];
      if (tags.length === 0) {
        throw new Error('No acoustic prompt tags were returned.');
      }

      logService.addLog(reasoningModel, 'REASONING', 'Acoustic Curation Result', {
        musicalReasoning: data.musicalReasoning,
        tags,
      });

      const newPrompts = new Map<string, Prompt>(pdjMidi.prompts);
      indices.forEach((idx, i) => {
        const id = `prompt-${idx}`;
        const prompt = newPrompts.get(id);
        const refinedText = tags[i % tags.length];
        if (prompt && refinedText) {
          newPrompts.set(id, {
            ...prompt,
            text: refinedText,
            weight: Number((0.7 + Math.random() * 0.25).toFixed(2)),
          });
        }
      });

      pdjMidi.prompts = newPrompts;
      liveMusicHelper.setWeightedPrompts(newPrompts);
    } catch (err: unknown) {
      const detail = formatErrorMessage(err, 'Please try again.');
      logService.addLog(reasoningModel, 'REASONING', 'Curation Error', detail);
      toastMessage.show(`AI prompt refinement failed: ${detail}`);
    }
  };

  pdjMidi.addEventListener('generate-prompt', async (e: Event) => {
    const { promptId } = (e as CustomEvent<{ promptId: string }>).detail;
    const idx = parseInt(promptId.split('-')[1], 10);
    if (Number.isNaN(idx)) return;

    const categoryMap: Record<number, string> = {
      0: 'Warm Gentle Nylon-String Acoustic Harp Arpeggios in C Major Pentatonic',
      1: 'Soft Sustained Low Cello Harmonies (Zero Sub-Bass Rumble)',
      2: 'Warm Mellow Viola Sustained Harmony & Legato',
      3: 'Subtle Felt-Piano Chords in C Major Pentatonic (Soft Wool Hammers)',
      4: 'Natural Warm Room Resonance & Gentle Air',
      5: 'Unhurried Grounding Harmonic Bed with Completely Even Gentle Dynamics',
    };

    const ctrl = Array.from(pdjMidi.shadowRoot?.querySelectorAll('prompt-controller') ?? []).find(
      (el: any) => el.promptId === promptId,
    ) as any;
    if (ctrl) ctrl.generating = true;
    try {
      await curatePromptsWithAI(categoryMap[idx] || 'Abyssal Acoustic Layer', [idx]);
    } finally {
      if (ctrl) ctrl.generating = false;
    }
  });

  const curateFullArrangement = async (style: string = 'Timber Sanctuary') => {
    if (studyLogger.active) {
      studyLogger.log('deviation', { kind: 'arrangement-blocked-during-study', style });
      toastMessage.show('Arrangement curation disabled during an active study session (deviation logged).');
      return;
    }
    const config = liveMusicHelper.getCurrentConfig();
    pdjMidi.composingArrangement = true;
    logService.addLog(reasoningModel, 'REASONING', 'Full Acoustic Arrangement Initiated', {
      genre: config.genre,
      style,
      bpm: config.bpm,
    });

    try {
      const res = await fetch('/api/curate/arrangement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style,
          genre: config.genre,
          mood: config.mood,
          key: 'C',
          scale: 'Major Pentatonic',
          bpm: config.bpm,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' && data.error ? data.error : `Arrangement failed (${res.status})`);
      }
      logService.addLog(reasoningModel, 'REASONING', 'Arrangement Result', data);

      const newPrompts = new Map<string, Prompt>(pdjMidi.prompts);
      const weights = [0.95, 0.85, 0.75, 0.85, 0.65, 0.7];
      let updatedSlots = 0;

      if (Array.isArray(data.rhythm)) {
        [0, 1, 2].forEach((idx, i) => {
          const id = `prompt-${idx}`;
          const p = newPrompts.get(id);
          const nextText = typeof data.rhythm[i] === 'string' ? data.rhythm[i].trim() : '';
          if (p && nextText) {
            newPrompts.set(id, { ...p, text: nextText, weight: weights[idx] });
            updatedSlots++;
          }
        });
      }

      if (Array.isArray(data.melodic)) {
        [3, 4].forEach((idx, i) => {
          const id = `prompt-${idx}`;
          const p = newPrompts.get(id);
          const nextText = typeof data.melodic[i] === 'string' ? data.melodic[i].trim() : '';
          if (p && nextText) {
            newPrompts.set(id, { ...p, text: nextText, weight: weights[idx] });
            updatedSlots++;
          }
        });
      }

      if (typeof data.atmosphere === 'string' && data.atmosphere.trim()) {
        const p = newPrompts.get('prompt-5');
        if (p) {
          newPrompts.set('prompt-5', { ...p, text: data.atmosphere.trim(), weight: weights[5] });
          updatedSlots++;
        }
      }

      if (updatedSlots === 0) {
        throw new Error('No acoustic arrangement layers were returned.');
      }

      pdjMidi.prompts = newPrompts;
      liveMusicHelper.setWeightedPrompts(newPrompts);
      toastMessage.show(`Composed: ${style}`);
    } catch (err: unknown) {
      const detail = formatErrorMessage(err, 'Please try again.');
      logService.addLog(reasoningModel, 'REASONING', 'Arrangement Error', detail);
      toastMessage.show(`AI arrangement failed: ${detail}`);
    } finally {
      pdjMidi.composingArrangement = false;
    }
  };

  pdjMidi.addEventListener('arrange-coherent', (e: CustomEvent) => curateFullArrangement(e.detail));
  pdjMidi.addEventListener('randomize-rhythmic', async () => {
    pdjMidi.curatingStrings = true;
    try {
      await curatePromptsWithAI('Warm Nylon Harp, Soft Sustained Low Cello & Mellow Viola Harmonies (No Percussion)', [0, 1, 2]);
    } finally {
      pdjMidi.curatingStrings = false;
    }
  });
  pdjMidi.addEventListener('randomize-melodic', async () => {
    pdjMidi.curatingMelodic = true;
    try {
      await curatePromptsWithAI('Subtle Felt-Piano Chords in C Major Pentatonic & Warm Room Resonance', [3, 4]);
    } finally {
      pdjMidi.curatingMelodic = false;
    }
  });
  pdjMidi.addEventListener('randomize-textural', () =>
    curatePromptsWithAI('Completely Even Grounding Harmonic Bed', [5]),
  );

  pdjMidi.addEventListener('prompts-changed', (e: Event) => {
    const { prompts } = (e as CustomEvent<any>).detail;
    liveMusicHelper.setWeightedPrompts(prompts);
  });

  // Tier-2 locked frozen path: studio transport is refused while frozen audio plays.
  pdjMidi.addEventListener('play-pause', () => {
    if (liveMusicHelper.frozenPlaying) { toastMessage.show('Frozen playback active — stop frozen audio first (locked mode).'); return; }
    liveMusicHelper.playPause().catch((err: Error) => toastMessage.show(err.message));
  });

  pdjMidi.addEventListener('frozen-file-selected', async (e: Event) => {
    const file = (e as CustomEvent<File>).detail;
    if (!file) return;
    try {
      if (pdjMidi.playbackState === 'playing' || pdjMidi.playbackState === 'loading') {
        liveMusicHelper.stop(); // locked mode: studio stopped for frozen verification playback
      }
      const bytes = await file.arrayBuffer();
      const hash = await sha256Hex(new Uint8Array(bytes)).catch(() => '(hash unavailable)');
      const buffer = await liveMusicHelper.decodeFrozen(bytes);
      const stats = liveMusicHelper.playFrozen(buffer);
      pdjMidi.frozenLabel = `${file.name} · ${buffer.duration.toFixed(1)}s · sha256:${hash.slice(0, 12)}… · ceiling in ${stats.peakInDbFs.toFixed(1)} → out ${stats.peakOutDbFs.toFixed(1)} dBFS`;
      sessionLog('frozen-playback', { fileName: file.name, sha256Hex: hash, durationSec: buffer.duration, peakInDbFs: stats.peakInDbFs, peakOutDbFs: stats.peakOutDbFs });
      toastMessage.show('Frozen verification playback (locked). Studio transport is disabled until stopped.');
    } catch (err) {
      toastMessage.show(`Frozen playback failed: ${err instanceof Error ? err.message : 'decode error'}`);
    }
  });

  pdjMidi.addEventListener('frozen-stop', () => {
    liveMusicHelper.stopFrozen();
    pdjMidi.frozenLabel = 'Frozen playback stopped';
  });

  pdjMidi.addEventListener('freeze-capture', async (e: Event) => {
    const durationSec = Number((e as CustomEvent<number>).detail) || 30;
    if (liveMusicHelper.frozenPlaying) { toastMessage.show('Stop frozen playback before capturing.'); return; }
    if (pdjMidi.playbackState !== 'playing') { toastMessage.show('Start the studio (Play) before Freeze — capture records live output.'); return; }
    try {
      pdjMidi.frozenBusy = true;
      toastMessage.show(`Freezing ${durationSec}s of live output…`);
      const captured = await liveMusicHelper.captureFrozen(durationSec);
      const wav = encodeWavPcm16(captured.channels, captured.sampleRate);
      const hash = await sha256Hex(wav);
      const settings = {
        ...liveMusicHelper.getCurrentConfig(),
        masterVolumeAtCapture: liveMusicHelper.getMasterVolume(),
        safetyStatsAtCapture: liveMusicHelper.getSafetyStats(),
      };
      const manifest = buildManifest({
        version: '1.0.0',
        capturedAtIso: new Date().toISOString(),
        channels: captured.channels,
        sampleRate: captured.sampleRate,
        sha256Hex: hash,
        settings,
      });
      const base = `abyssal-freeze-v1.0.0-${manifest.capturedAtIso.replace(/[:.]/g, '-')}`;
      downloadBytes(wav, `${base}.wav`, 'audio/wav');
      setTimeout(() => downloadBytes(new TextEncoder().encode(JSON.stringify(manifest, null, 2)), `${base}.manifest.json`, 'application/json'), 600);
      pdjMidi.frozenLabel = `Frozen v1.0.0 captured · sha256:${hash.slice(0, 12)}… · verify: npm run verify:rig -- ${base}.wav`;
      sessionLog('frozen-capture', { sha256Hex: hash, fileName: `${base}.wav`, durationSec, peakDbFs: manifest.peakDbFs, rmsDbFs: manifest.rmsDbFs });
      toastMessage.show('Frozen WAV + manifest downloaded. Verify with the rig before any tempo/scale label.');
    } catch (err) {
      toastMessage.show(`Freeze failed: ${err instanceof Error ? err.message : 'capture error'}`);
    } finally {
      pdjMidi.frozenBusy = false;
    }
  });

  // ---- Tier-3 study session wiring (mirrors events into the study logger) ----
  let syncCount = 0;
  pdjMidi.addEventListener('study-start', (e: Event) => {
    const { horseId, operatorId, conditionCode } = (e as CustomEvent<{ horseId: string; operatorId: string; conditionCode: string }>).detail;
    if (studyLogger.active) { toastMessage.show('A study session is already active.'); return; }
    if (!horseId?.trim()) { toastMessage.show('Enter a pseudonymised horse_id before starting a study session.'); return; }
    const sessionId = (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ?? `study-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    let calibration = null as unknown as CalibrationRecord | null;
    try { const raw = localStorage.getItem(CALIBRATION_STORAGE_KEY); if (raw) calibration = JSON.parse(raw) as CalibrationRecord; } catch { /* ignore */ }
    try {
      studyLogger.start({
        sessionId,
        horseId: horseId.trim(),
        conditionCode: conditionCode || 'BLINDED-A',
        operatorId: operatorId?.trim() || 'unknown',
        startedAtIso: new Date().toISOString(),
        versions: { app: 'abyssal-motion workspace', liveModel: model, reasoningModel },
        stimulus: liveMusicHelper.frozenPlaying ? { type: 'frozen' } : pdjMidi.playbackState === 'playing' ? { type: 'live-studio' } : { type: 'none' },
        device: { label: `${navigator.platform ?? 'device'} (specify phone model for WP2)`, masterVolume: liveMusicHelper.getMasterVolume() },
        calibration,
      });
    } catch (err) { toastMessage.show(`Study start failed: ${err instanceof Error ? err.message : 'error'}`); return; }
    pdjMidi.studyActive = true;
    pdjMidi.studyLabel = `Session ${sessionId.slice(0, 8)}… · ${conditionCode} · horse ${horseId.trim()}`;
    sessionLog('config-snapshot', { config: liveMusicHelper.getCurrentConfig(), safetyStats: liveMusicHelper.getSafetyStats(), postDspLevels: liveMusicHelper.getPostDspLevels() });
    toastMessage.show('Study session started — all parameter/playback events are being logged.');
  });

  pdjMidi.addEventListener('study-sync', () => {
    syncCount++;
    sessionLog('sync-marker', { n: syncCount, flash: true, toneHz: 1200 });
    liveMusicHelper.triggerPentatonicNote(1200, 'harp');
  });

  pdjMidi.addEventListener('study-observation', (e: Event) => {
    const note = (e as CustomEvent<{ note: string }>).detail.note;
    sessionLog('observation', { note });
    if (studyLogger.active) toastMessage.show('Observation logged.');
  });

  pdjMidi.addEventListener('study-slm-selected', async (e: Event) => {
    const file = (e as CustomEvent<File>).detail;
    if (!file) return;
    if (!studyLogger.active) { toastMessage.show('Start a study session before importing an SLM log.'); return; }
    const text = await file.text();
    const hash = await sha256Hex(new TextEncoder().encode(text)).catch(() => '(hash unavailable)');
    sessionLog('slm-import', { fileName: file.name, sha256Hex: hash, ...summarizeSlmText(text) });
    toastMessage.show(`SLM log imported (summary logged, sha256:${hash.slice(0, 12)}…).`);
  });

  pdjMidi.addEventListener('study-stop', async (e: Event) => {
    const reason = (e as CustomEvent<{ reason?: string }>).detail.reason ?? 'operator-stop';
    if (!studyLogger.active) { toastMessage.show('No active study session.'); return; }
    sessionLog('safety-snapshot', { safetyStats: liveMusicHelper.getSafetyStats(), postDspLevels: liveMusicHelper.getPostDspLevels(), config: liveMusicHelper.getCurrentConfig() });
    const packet = studyLogger.stop(reason);
    pdjMidi.studyActive = false;
    pdjMidi.studyLabel = `Stopped ${packet.header.sessionId.slice(0, 8)}… · ${packet.events.length} events · export ready`;
    await new Promise((r) => setTimeout(r, 400)); // let transport flush session-stop
    downloadBytes(new TextEncoder().encode(studyLogger.exportLastJson()), `study-${packet.header.sessionId}.json`, 'application/json');
    toastMessage.show('Study session stopped — JSON packet downloaded (server JSONL retained).');
  });

  pdjMidi.addEventListener('study-export', (e: Event) => {
    const format = (e as CustomEvent<{ format: string }>).detail.format;
    try {
      if (format === 'csv') downloadBytes(new TextEncoder().encode(studyLogger.exportLastCsv()), `study-${studyLogger.lastPacket?.header.sessionId ?? 'session'}.csv`, 'text/csv');
      else downloadBytes(new TextEncoder().encode(studyLogger.exportLastJson()), `study-${studyLogger.lastPacket?.header.sessionId ?? 'session'}.json`, 'application/json');
    } catch { toastMessage.show('No completed study packet yet — stop a session first (server JSONL export also available).'); }
  });

  // Event mirroring (no-ops unless a session is active)
  for (const [evt, type] of [
    ['conditioning-dsp-changed', 'conditioning-dsp'],
    ['lyria-config-changed', 'lyria-config'],
    ['protocol-changed', 'preset'],
    ['bpm-changed', 'bpm'],
    ['eq-change', 'eq'],
    ['audition-note', 'audition-note'],
    ['pentatonic-voicing', 'pentatonic-voicing'],
    ['breath-config', 'breath-config'],
    ['timer-changed', 'timer'],
    ['harmonic-vibe-changed', 'harmonic-vibe'],
    ['mood-changed', 'mood'],
    ['velvet-changed', 'velvet'],
    ['master-volume-changed', 'master-volume'],
  ] as const) {
    pdjMidi.addEventListener(evt, (e: Event) => sessionLog(type, { detail: (e as CustomEvent<unknown>).detail }));
  }
  pdjMidi.addEventListener('prompts-changed', (e: Event) => {
    const prompts = (e as CustomEvent<{ prompts: Map<string, Prompt> }>).detail.prompts;
    sessionLog('prompts', { prompts: prompts ? Array.from(prompts.values()) : [] });
  });
  liveMusicHelper.addEventListener('playback-state-changed', (e: Event) => {
    sessionLog('playback', { state: (e as CustomEvent<string>).detail, safetyStats: liveMusicHelper.getSafetyStats() });
  });

  pdjMidi.addEventListener('stop', () => {
    liveMusicHelper.stop();
  });

  pdjMidi.addEventListener('restart', () => liveMusicHelper.restart());

  audioAnalyser.addEventListener('audio-level-changed', (e: Event) => (pdjMidi.audioLevel = (e as CustomEvent<number>).detail));

  liveMusicHelper.addEventListener('playback-state-changed', (e: Event) => {
    const state = (e as CustomEvent<PlaybackState>).detail;
    pdjMidi.playbackState = state;
    state === 'playing' ? audioAnalyser.start() : audioAnalyser.stop();
  });
}

function buildInitialPrompts() {
  const prompts = new Map<string, Prompt>();
  const defaults = [
    'Warm gentle nylon-string acoustic harp arpeggios, C major pentatonic',
    'Soft sustained low cello harmonies, warm bowed wood resonance',
    'Gentle mellow viola legato harmony, smooth predictable phrasing',
    'Subtle felt-piano chords in C major pentatonic, soft damped hammers',
    'Natural warm room resonance, serene acoustic bloom',
    'Even gentle grounding harmonic bed, few transients or swells intended',
  ];
  const initialWeights = [0.95, 0.85, 0.75, 0.85, 0.65, 0.7];
  const colors = [
    '#d4a359', // Burnished Brass
    '#7fa68a', // Meadow Sage
    '#b89872', // Warm Cedar
    '#c7a67b', // Felt Wool
    '#9e8c76', // Aged Timber
    '#8da693', // Soft Pasture
  ];
  for (let i = 0; i < 6; i++) {
    const id = `prompt-${i}`;
    prompts.set(id, {
      promptId: id,
      text: defaults[i],
      weight: initialWeights[i],
      cc: i + 10,
      color: colors[i] || '#d4a359',
      category: i < 3 ? 'drums' : 'else',
      active: true,
    });
  }
  return prompts;
}

function crossfadeProtocolWeights(pdjMidi: any, liveMusicHelper: LiveMusicHelper, targetWeights: number[]) {
  if (activeCrossfadeTimer) {
    clearInterval(activeCrossfadeTimer);
    activeCrossfadeTimer = null;
  }

  const startWeights = Array.from({ length: 6 }, (_, i) => pdjMidi.prompts.get(`prompt-${i}`)?.weight ?? 0.5);
  const steps = 10;
  let currentStep = 0;

  activeCrossfadeTimer = setInterval(() => {
    currentStep++;
    const t = currentStep / steps;
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const prompts = new Map<string, Prompt>(pdjMidi.prompts);
    targetWeights.forEach((target, i) => {
      const p = prompts.get(`prompt-${i}`);
      if (p) {
        p.weight = Number((startWeights[i] + (target - startWeights[i]) * eased).toFixed(2));
      }
    });
    pdjMidi.prompts = prompts;
    liveMusicHelper.setWeightedPrompts(prompts);

    if (currentStep >= steps && activeCrossfadeTimer) {
      clearInterval(activeCrossfadeTimer);
      activeCrossfadeTimer = null;
    }
  }, 160);
}

main();
