/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
export interface Prompt {
  readonly promptId: string;
  text: string;
  weight: number;
  cc: number;
  color: string;
  category: 'drums' | 'else';
  active?: boolean;
}

export interface ControlChange {
  channel: number;
  cc: number;
  value: number;
}

// (LatentChunk removed in Tier-4 dead-code quarantine — was unreferenced.)

export type PlaybackState = 'stopped' | 'playing' | 'loading' | 'paused';

/** Tier-4 typed event details (replacing ad-hoc inline casts where adopted). */
export type ControlSource = 'midi' | 'pointer' | 'wheel' | 'keyboard' | 'control';

export interface ConditioningDspChangeDetail {
  param: string;
  value: number;
  source?: ControlSource | string;
}

export interface LyriaParamChangeDetail {
  param: string;
  value: unknown;
  source?: ControlSource | string;
}

export type LyriaGenerationMode = 'QUALITY' | 'DIVERSITY' | 'VOCALIZATION';

export interface LyriaConfigState {
  bpm: number;
  guidance: number;
  density: number;
  brightness: number;
  temperature: number;
  scaleEnum: string;
  musicGenerationMode: LyriaGenerationMode;
  muteBass: boolean;
  muteDrums: boolean;
  negativeFilterEnabled: boolean;
}

// (EquineAudioConditioning removed in Tier-4 dead-code quarantine — was unreferenced;
//  conditioning parameters now live in utils/Safety.ts AUDIO_PARAMS.)

export type BreathPatternId = '4-2-6' | '4-4-4' | '5-0-5';

export interface LatentSeed {
  id: string;
  timestamp: number;
  prompts: Prompt[];
  dominantColor: string;
  label: string;
  audioTokenData?: string;
}
