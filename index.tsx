/**
 * @fileoverview Equine Wellness & Barn Relaxation Acoustic Composition Studio
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PlaybackState, Prompt, LatentSeed, LyriaGenerationMode } from './types';
import { PromptDjMidi } from './components/PromptDjMidi';
import { ToastMessage } from './components/ToastMessage';
import { LiveMusicHelper } from './utils/LiveMusicHelper';
import { AudioAnalyser } from './utils/AudioAnalyser';
import { logService } from './utils/LogService';

const model = 'lyria-realtime-exp';
const reasoningModel = 'gemini-4-hydrogen';

let activeCrossfadeTimer: ReturnType<typeof setInterval> | null = null;

function main() {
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

  const audioAnalyser = new AudioAnalyser(liveMusicHelper.audioContext);
  liveMusicHelper.extraDestination = audioAnalyser.node;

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

  pdjMidi.addEventListener('equine-dsp-changed', (e: CustomEvent<{ param: string; value: number }>) => {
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
    liveMusicHelper.injectAudioSeed(e.detail);
    toastMessage.show('Seed Injected: Model grounded to previous calm state.');
  });

  pdjMidi.addEventListener('active-seeds-updated', (e: CustomEvent) => {
    const seeds = e.detail;
    liveMusicHelper.syncActiveSeeds(seeds);
    toastMessage.show(`Active Loop Updated: ${seeds.length} seeds grounded.`);
  });

  pdjMidi.addEventListener('reset-engine', async () => {
    toastMessage.show('Resetting Acoustic Engine...');
    await liveMusicHelper.restart();
    toastMessage.show('Engine Ready.');
  });

  pdjMidi.addEventListener('genre-changed', (e: Event) => {
    const genre = (e as CustomEvent<string>).detail;
    liveMusicHelper.setGenre(genre);
  });

  pdjMidi.addEventListener('mood-changed', (e: Event) => {
    const mood = (e as CustomEvent<string>).detail;
    liveMusicHelper.setMood(mood);
  });

  pdjMidi.addEventListener('key-changed', (e: Event) => {
    const key = (e as CustomEvent<string>).detail;
    liveMusicHelper.setKey(key);
    pdjMidi.setScaleEnumLabel(liveMusicHelper.resolveScaleEnum());
  });

  pdjMidi.addEventListener('scale-changed', (e: Event) => {
    const scale = (e as CustomEvent<string>).detail;
    liveMusicHelper.setScale(scale);
    pdjMidi.setScaleEnumLabel(liveMusicHelper.resolveScaleEnum());
  });

  pdjMidi.addEventListener('key-scale-active-changed', (e: Event) => {
    const active = (e as CustomEvent<boolean>).detail;
    liveMusicHelper.setKeyScaleActive(active);
    pdjMidi.setScaleEnumLabel(liveMusicHelper.resolveScaleEnum());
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
      case 'musicGenerationMode':
        liveMusicHelper.setMusicGenerationMode(value as LyriaGenerationMode);
        break;
      case 'muteDrums':
        liveMusicHelper.setMuteDrums(Boolean(value));
        break;
      case 'muteBass':
        liveMusicHelper.setMuteBass(Boolean(value));
        break;
      case 'negativeFilterEnabled':
        liveMusicHelper.setNegativeFilterEnabled(Boolean(value));
        break;
    }
  });

  pdjMidi.addEventListener('protocol-changed', (e: Event) => {
    const scene = (e as CustomEvent<string | null>).detail;
    liveMusicHelper.setProtocol(scene);

    // Stem weights: [Harp, Cello, Viola, Felt Piano, Barn Resonance, Breath Bed]
    if (scene === 'Stall Settling') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.95, 0.75, 0.65, 0.85, 0.7, 0.7]);
    else if (scene === 'Grooming & Bonding') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [1.0, 0.85, 0.85, 0.9, 0.6, 0.65]);
    else if (scene === 'Deep Rest') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.65, 1.0, 0.9, 0.65, 0.75, 0.95]);
    else if (scene === 'Twilight Barn') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.85, 0.9, 0.75, 0.8, 0.95, 0.8]);
    else if (scene === 'Equine Bodywork') crossfadeProtocolWeights(pdjMidi, liveMusicHelper, [0.8, 0.95, 0.85, 0.75, 0.7, 0.9]);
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
      4: 'Natural Warm Wooden Barn Room Resonance & Gentle Air',
      5: 'Unhurried Grounding Harmonic Bed with Completely Even Gentle Dynamics',
    };

    const ctrl = Array.from(pdjMidi.shadowRoot?.querySelectorAll('prompt-controller') ?? []).find(
      (el: any) => el.promptId === promptId,
    ) as any;
    if (ctrl) ctrl.generating = true;
    try {
      await curatePromptsWithAI(categoryMap[idx] || 'Equine Wellness Acoustic Layer', [idx]);
    } finally {
      if (ctrl) ctrl.generating = false;
    }
  });

  const curateFullArrangement = async (style: string = 'Equine Barn Sanctuary') => {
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
      await curatePromptsWithAI('Subtle Felt-Piano Chords in C Major Pentatonic & Warm Wooden Barn Room Resonance', [3, 4]);
    } finally {
      pdjMidi.curatingMelodic = false;
    }
  });
  pdjMidi.addEventListener('randomize-textural', () =>
    curatePromptsWithAI('Completely Even Parasympathetic Grounding Harmonic Bed', [5]),
  );

  pdjMidi.addEventListener('prompts-changed', (e: Event) => {
    const { prompts } = (e as CustomEvent<any>).detail;
    liveMusicHelper.setWeightedPrompts(prompts);
  });

  pdjMidi.addEventListener('play-pause', () => {
    liveMusicHelper.playPause().catch((err: Error) => toastMessage.show(err.message));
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
    'Natural warm wooden barn room resonance, serene acoustic bloom',
    'Even gentle grounding harmonic bed, zero transients or swells',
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
