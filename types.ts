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

export interface LatentChunk {
  id: string;
  data: string; // base64
  timestamp: number;
}

export type PlaybackState = 'stopped' | 'playing' | 'loading' | 'paused';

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

export interface EquineAudioConditioning {
  subRumbleCutHz: number; // 40..140 Hz high-pass
  transientSoftenerHz: number; // 2200..8500 Hz low-pass
  dynamicEvenness: number; // 0..1 gentle compressor ceiling
  roomResonance: number; // 0..1 warm wooden barn convolver mix
  breathSyncDepth: number; // 0..1 subtle parasympathetic breathing sway
}

export type BreathPatternId = '4-2-6' | '4-4-4' | '5-0-5';

export interface LatentSeed {
  id: string;
  timestamp: number;
  prompts: Prompt[];
  dominantColor: string;
  label: string;
  audioTokenData?: string;
}
