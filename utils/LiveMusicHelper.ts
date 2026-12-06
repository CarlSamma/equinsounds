/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import type { PlaybackState, Prompt, LatentSeed, LyriaConfigState, LyriaGenerationMode } from '../types';
import { decode, decodeAudioData } from './audio';
import { throttle } from './throttle';
import { logService } from './LogService';

interface AudioChunk {
  data?: string;
  mimeType?: string;
}

interface LiveMusicProxySession {
  setWeightedPrompts(params: { weightedPrompts: Array<{ text: string; weight: number }> }): Promise<void>;
  setMusicGenerationConfig(params: {
    musicGenerationConfig: Record<string, unknown>;
    resetAfterConfig?: boolean;
  }): Promise<void>;
  resetContext(): void;
  sendRealtimeInput(inputs: Array<{ mimeType: string; data: string }>): Promise<void>;
  play(): void;
  pause(): void;
  stop(): void;
  close(): void;
}

const KEY_SCALE_TO_ENUM: Record<string, string> = {
  'F Minor': 'A_FLAT_MAJOR_F_MINOR',
  'G# Major': 'A_FLAT_MAJOR_F_MINOR',
  'B Minor': 'D_MAJOR_B_MINOR',
  'D Major': 'D_MAJOR_B_MINOR',
  'E Minor': 'G_MAJOR_E_MINOR',
  'G Major': 'G_MAJOR_E_MINOR',
  'G Minor': 'B_FLAT_MAJOR_G_MINOR',
  'A# Major': 'B_FLAT_MAJOR_G_MINOR',
  'A Minor': 'C_MAJOR_A_MINOR',
  'C Major': 'C_MAJOR_A_MINOR',
  'D Minor': 'F_MAJOR_D_MINOR',
  'F Major': 'F_MAJOR_D_MINOR',
  'C Minor': 'E_FLAT_MAJOR_C_MINOR',
  'D# Major': 'E_FLAT_MAJOR_C_MINOR',
  'F# Minor': 'A_MAJOR_G_FLAT_MINOR',
  'A Major': 'A_MAJOR_G_FLAT_MINOR',
  'C# Minor': 'E_MAJOR_D_FLAT_MINOR',
  'E Major': 'E_MAJOR_D_FLAT_MINOR',
  'G# Minor': 'B_MAJOR_A_FLAT_MINOR',
  'B Major': 'B_MAJOR_A_FLAT_MINOR',
  'D# Minor': 'G_FLAT_MAJOR_E_FLAT_MINOR',
  'F# Major': 'G_FLAT_MAJOR_E_FLAT_MINOR',
  'A# Minor': 'D_FLAT_MAJOR_B_FLAT_MINOR',
  'C# Major': 'D_FLAT_MAJOR_B_FLAT_MINOR',
};

export class LiveMusicHelper extends EventTarget {
  private model: string;

  private session: LiveMusicProxySession | null = null;
  private sessionPromise: Promise<LiveMusicProxySession> | null = null;
  private ws: WebSocket | null = null;

  private connectionError = false;
  private isIntentionallyStopping = false;
  private isRestarting = false;
  private isSessionSetupLogged = false;

  private nextStartTime = 0;
  private bufferTime = 2.2;

  public readonly audioContext: AudioContext;
  public extraDestination: AudioNode | null = null;

  private outputNode: GainNode;
  private postEqSum: GainNode;

  // Equine-Safe Acoustic Conditioning Chain
  private subRumbleFilter: BiquadFilterNode;
  private eqLow: BiquadFilterNode;
  private eqMid: BiquadFilterNode;
  private masterLowPass: BiquadFilterNode;
  private masterCompressor: DynamicsCompressorNode;

  // Warm Wooden Barn Room Resonance (Procedural Convolver)
  private barnConvolver: ConvolverNode;
  private reverbToneFilter: BiquadFilterNode;
  private dryGain: GainNode;
  private wetGain: GainNode;

  private playbackState: PlaybackState = 'stopped';

  private prompts: Map<string, Prompt> = new Map();

  // Equine Wellness Acoustic Defaults (56 BPM, C Major Pentatonic)
  private bpm = 56;
  private guidance = 5.2;
  private density = 0.36;
  private brightness = 0.34;
  private temperature = 0.35;
  private musicGenerationMode: LyriaGenerationMode = 'QUALITY';
  private muteBass = false;
  private muteDrums = true;
  private negativeFilterEnabled = true;

  private currentGenre = 'Equine Wellness Acoustic';
  private currentMood = 'Serene & Grounding';
  private currentScale = 'Major';
  private currentKey = 'C';
  private scaleEnumOverride: string | null = 'C_MAJOR_A_MINOR';

  private activeProtocol: string | null = 'Stall Settling';
  private velvetValue = 0.35;
  private keyScaleActive = true;
  private harmonicVibe = 0.45;
  private pentatonicFocus = 'C Major Pentatonic (C-D-E-G-A)';

  private subRumbleCutHz = 70;
  private transientSoftenerHz = 5000;
  private dynamicEvenness = 0.85;
  private roomResonance = 0.45;

  private structuralResetTimer: ReturnType<typeof setTimeout> | null = null;

  private activeSeeds: LatentSeed[] = [];

  private emitSeed = throttle((audioData: string) => {
    const fallback: Prompt = { promptId: 'sys', text: '', weight: 0, cc: 0, color: '#d4a359', category: 'else' };
    const dominant = this.activePrompts.reduce(
      (prev, curr) => (Math.abs(curr.weight) > Math.abs(prev.weight) ? curr : prev),
      this.activePrompts[0] || fallback,
    );

    const seed: LatentSeed = {
      id: Date.now().toString(16),
      timestamp: Date.now(),
      prompts: Array.from(this.prompts.values()).map((p) => ({ ...p })),
      dominantColor: dominant.color || '#d4a359',
      label: this.currentGenre,
      audioTokenData: audioData,
    };
    this.dispatchEvent(new CustomEvent('latent-update', { detail: seed }));
  }, 4000);

  constructor(model: string) {
    super();
    this.model = model;
    this.audioContext = new AudioContext({ sampleRate: 48000 });

    this.outputNode = this.audioContext.createGain();
    this.postEqSum = this.audioContext.createGain();

    // 1. Sub-Bass Rumble High-Pass (removes <70Hz barn rumble)
    this.subRumbleFilter = this.audioContext.createBiquadFilter();
    this.subRumbleFilter.type = 'highpass';
    this.subRumbleFilter.frequency.value = this.subRumbleCutHz;
    this.subRumbleFilter.Q.value = 0.65;

    // 2. Gentle Spectral Balancing EQ
    this.eqLow = this.audioContext.createBiquadFilter();
    this.eqLow.type = 'lowshelf';
    this.eqLow.frequency.value = 240;
    this.eqLow.gain.value = 0;

    this.eqMid = this.audioContext.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.value = 900;
    this.eqMid.Q.value = 0.9;
    this.eqMid.gain.value = 0;

    // 3. Transient Softening Low-Pass (prevents sharp high-frequency transients)
    this.masterLowPass = this.audioContext.createBiquadFilter();
    this.masterLowPass.type = 'lowpass';
    this.masterLowPass.frequency.value = this.transientSoftenerHz;
    this.masterLowPass.Q.value = 0.55;

    // 4. Warm Timber Barn Room Impulse Response (Convolver)
    this.barnConvolver = this.audioContext.createConvolver();
    this.barnConvolver.buffer = this.buildWarmBarnImpulse(2.1, 2.8);

    this.reverbToneFilter = this.audioContext.createBiquadFilter();
    this.reverbToneFilter.type = 'lowpass';
    this.reverbToneFilter.frequency.value = 2600;
    this.reverbToneFilter.Q.value = 0.5;

    this.dryGain = this.audioContext.createGain();
    this.dryGain.gain.value = 0.85;

    this.wetGain = this.audioContext.createGain();
    this.wetGain.gain.value = this.roomResonance * 0.45;

    // 5. Even-Dynamics Soft Limiter (prevents sudden volume swells)
    this.masterCompressor = this.audioContext.createDynamicsCompressor();
    this.applyDynamicEvenness(this.dynamicEvenness);

    // Signal Graph:
    // outputNode -> subRumbleFilter -> eqLow -> eqMid -> masterLowPass -> (dry + barnConvolver) -> postEqSum -> masterCompressor -> destination
    this.outputNode.connect(this.subRumbleFilter);
    this.subRumbleFilter.connect(this.eqLow);
    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.masterLowPass);

    this.masterLowPass.connect(this.dryGain);
    this.dryGain.connect(this.postEqSum);

    this.masterLowPass.connect(this.barnConvolver);
    this.barnConvolver.connect(this.reverbToneFilter);
    this.reverbToneFilter.connect(this.wetGain);
    this.wetGain.connect(this.postEqSum);

    this.postEqSum.connect(this.masterCompressor);
    this.masterCompressor.connect(this.audioContext.destination);
  }

  private buildWarmBarnImpulse(durationSec: number, decayRate: number): AudioBuffer {
    const sampleRate = this.audioContext.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = this.audioContext.createBuffer(2, length, sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Soft early timber reflections + smooth exponential decay
        const envelope = Math.pow(1 - t, decayRate) * (1 - Math.exp(-i / (sampleRate * 0.015)));
        const white = Math.random() * 2 - 1;
        // One-pole lowpass inside IR for warm wood absorption
        prev = prev * 0.65 + white * 0.35;
        data[i] = prev * envelope * 0.55;
      }
    }
    return impulse;
  }

  private applyDynamicEvenness(amount: number) {
    const clamped = Math.max(0, Math.min(1, amount));
    this.dynamicEvenness = clamped;
    // Higher evenness -> lower threshold (-32 dB), gentle ratio (5:1), slow transparent attack
    this.masterCompressor.threshold.setTargetAtTime(-14 - clamped * 18, this.audioContext.currentTime, 0.1);
    this.masterCompressor.knee.setTargetAtTime(24 + clamped * 16, this.audioContext.currentTime, 0.1);
    this.masterCompressor.ratio.setTargetAtTime(2 + clamped * 4, this.audioContext.currentTime, 0.1);
    this.masterCompressor.attack.setTargetAtTime(0.015 + (1 - clamped) * 0.03, this.audioContext.currentTime, 0.1);
    this.masterCompressor.release.setTargetAtTime(0.28 + clamped * 0.25, this.audioContext.currentTime, 0.1);
  }

  public setSubRumbleCut(hz: number) {
    const clamped = Math.max(35, Math.min(160, hz));
    this.subRumbleCutHz = clamped;
    this.subRumbleFilter.frequency.setTargetAtTime(clamped, this.audioContext.currentTime, 0.08);
  }

  public setTransientSoftener(hz: number) {
    const clamped = Math.max(1800, Math.min(12000, hz));
    this.transientSoftenerHz = clamped;
    this.masterLowPass.frequency.setTargetAtTime(clamped, this.audioContext.currentTime, 0.08);
  }

  public setDynamicEvenness(amount: number) {
    this.applyDynamicEvenness(amount);
  }

  public setRoomResonance(wet: number) {
    const clamped = Math.max(0, Math.min(1, wet));
    this.roomResonance = clamped;
    this.wetGain.gain.setTargetAtTime(clamped * 0.55, this.audioContext.currentTime, 0.1);
    this.dryGain.gain.setTargetAtTime(0.95 - clamped * 0.2, this.audioContext.currentTime, 0.1);
  }

  public setEqLow(normalizedValue: number) {
    const gain = normalizedValue * 24 - 16;
    this.eqLow.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.1);
  }

  public setEqMid(normalizedValue: number) {
    const gain = normalizedValue * 24 - 16;
    this.eqMid.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.1);
  }

  public setFilterCutoff(normalizedValue: number) {
    const minFreq = 1800;
    const maxFreq = 9000;
    const freq = minFreq + (maxFreq - minFreq) * (normalizedValue * normalizedValue);
    this.setTransientSoftener(freq);
  }

  /**
   * Triggers a gentle, transient-free nylon harp or felt-piano note directly
   * through the Barn Room Reverb chain so users can audition C Major Pentatonic voicings.
   */
  public triggerPentatonicNote(freq: number, timbre: 'harp' | 'felt' = 'harp') {
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume();
    }
    const now = this.audioContext.currentTime;

    const osc1 = this.audioContext.createOscillator();
    const osc2 = this.audioContext.createOscillator();
    const noteFilter = this.audioContext.createBiquadFilter();
    const env = this.audioContext.createGain();

    if (timbre === 'harp') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      noteFilter.type = 'lowpass';
      noteFilter.frequency.setValueAtTime(1400, now);
      noteFilter.frequency.exponentialRampToValueAtTime(480, now + 2.2);

      // Soft nylon pluck envelope (zero harsh transient)
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.11, now + 0.045);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);
    } else {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 0.5, now);
      noteFilter.type = 'lowpass';
      noteFilter.frequency.setValueAtTime(950, now);
      noteFilter.frequency.exponentialRampToValueAtTime(320, now + 3.0);

      // Felt-piano wool hammer envelope
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.12, now + 0.075);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
    }

    const subMix = this.audioContext.createGain();
    subMix.gain.value = 0.25;

    osc1.connect(noteFilter);
    osc2.connect(subMix);
    subMix.connect(noteFilter);
    noteFilter.connect(env);
    env.connect(this.outputNode);
    if (this.extraDestination) env.connect(this.extraDestination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 3.6);
    osc2.stop(now + 3.6);
  }

  public setGenre(g: string) {
    this.currentGenre = g;
    this.setWeightedPrompts(this.prompts);
  }

  public setMood(m: string) {
    this.currentMood = m;
    this.setWeightedPrompts(this.prompts);
  }

  public setKey(k: string) {
    this.currentKey = k;
    this.scaleEnumOverride = null;
    this.scheduleStructuralConfigReset();
    this.setWeightedPrompts(this.prompts);
  }

  public setScale(s: string) {
    this.currentScale = s;
    this.scaleEnumOverride = null;
    this.scheduleStructuralConfigReset();
    this.setWeightedPrompts(this.prompts);
  }

  public setPentatonicFocus(label: string) {
    this.pentatonicFocus = label;
    this.setWeightedPrompts(this.prompts);
  }

  public setLyriaScaleEnum(scaleEnum: string) {
    this.scaleEnumOverride = scaleEnum;
    this.scheduleStructuralConfigReset();
    this.setWeightedPrompts(this.prompts);
  }

  public setVelvetValue(v: number) {
    this.velvetValue = v;
    this.setWeightedPrompts(this.prompts);
  }

  public setBpm(b: number) {
    const clamped = Math.max(40, Math.min(120, Math.round(b)));
    if (this.bpm === clamped) return;
    this.bpm = clamped;
    this.scheduleStructuralConfigReset();
    this.setWeightedPrompts(this.prompts);
  }

  public setKeyScaleActive(active: boolean) {
    this.keyScaleActive = active;
    this.scheduleStructuralConfigReset();
    this.setWeightedPrompts(this.prompts);
  }

  public setHarmonicVibe(v: number) {
    this.harmonicVibe = v;
    this.setWeightedPrompts(this.prompts);
  }

  public setDensity(v: number) {
    this.density = Math.max(0, Math.min(1, v));
    this.updateLiveConfig();
  }

  public setBrightness(v: number) {
    this.brightness = Math.max(0, Math.min(1, v));
    this.updateLiveConfig();
  }

  public setGuidance(v: number) {
    this.guidance = Math.max(0, Math.min(6, v));
    this.updateLiveConfig();
  }

  public setTemperature(v: number) {
    this.temperature = Math.max(0, Math.min(3, v));
    this.updateLiveConfig();
  }

  public setMusicGenerationMode(mode: LyriaGenerationMode) {
    this.musicGenerationMode = mode;
    this.updateLiveConfig();
    this.setWeightedPrompts(this.prompts);
  }

  public setMuteBass(muted: boolean) {
    this.muteBass = muted;
    this.updateLiveConfig();
  }

  public setMuteDrums(muted: boolean) {
    this.muteDrums = muted;
    this.updateLiveConfig();
  }

  public setNegativeFilterEnabled(enabled: boolean) {
    this.negativeFilterEnabled = enabled;
    this.setWeightedPrompts(this.prompts);
  }

  public resolveScaleEnum(): string {
    if (!this.keyScaleActive) return 'SCALE_UNSPECIFIED';
    if (this.scaleEnumOverride) return this.scaleEnumOverride;
    const direct = KEY_SCALE_TO_ENUM[`${this.currentKey} ${this.currentScale}`];
    if (direct) return direct;
    const fallbackMajor = KEY_SCALE_TO_ENUM[`${this.currentKey} Major`];
    return fallbackMajor || 'C_MAJOR_A_MINOR';
  }

  public getLyriaConfig(): LyriaConfigState {
    return {
      bpm: this.bpm,
      guidance: this.guidance,
      density: this.density,
      brightness: this.brightness,
      temperature: this.temperature,
      scaleEnum: this.resolveScaleEnum(),
      musicGenerationMode: this.musicGenerationMode,
      muteBass: this.muteBass,
      muteDrums: this.muteDrums,
      negativeFilterEnabled: this.negativeFilterEnabled,
    };
  }

  public getCurrentConfig() {
    return {
      genre: this.currentGenre,
      mood: this.currentMood,
      key: this.currentKey,
      scale: this.currentScale,
      velvetValue: this.velvetValue,
      ...this.getLyriaConfig(),
    };
  }

  private buildMusicGenerationConfigPayload(): Record<string, unknown> {
    // Lyria API enforces [60, 200] on the numeric config field; for 40..59 BPM we send 60 and enforce 56 BPM half-time pulse in the weighted style guide.
    const apiBpm = Math.max(60, Math.min(200, Math.round(this.bpm)));
    return {
      bpm: apiBpm,
      guidance: Number(this.guidance.toFixed(2)),
      density: Number(this.density.toFixed(2)),
      brightness: Number(this.brightness.toFixed(2)),
      temperature: Number(this.temperature.toFixed(2)),
      scale: this.resolveScaleEnum(),
      musicGenerationMode: this.musicGenerationMode,
      muteBass: this.muteBass,
      muteDrums: this.muteDrums,
    };
  }

  private scheduleStructuralConfigReset() {
    if (!this.session || this.connectionError) return;
    if (this.structuralResetTimer) clearTimeout(this.structuralResetTimer);
    this.structuralResetTimer = setTimeout(() => {
      this.structuralResetTimer = null;
      void this.sendMusicGenerationConfig(true);
    }, 350);
  }

  private readonly updateLiveConfig = throttle(() => {
    void this.sendMusicGenerationConfig(false);
  }, 120);

  private async sendMusicGenerationConfig(resetAfterConfig: boolean) {
    if (!this.session || this.connectionError) return;
    const musicGenerationConfig = this.buildMusicGenerationConfigPayload();
    try {
      await this.session.setMusicGenerationConfig({
        musicGenerationConfig,
        resetAfterConfig,
      });
      logService.addLog(
        this.model,
        'GENERATIVE',
        resetAfterConfig ? 'Config + ResetContext' : 'Lyria Config Update',
        musicGenerationConfig,
      );
    } catch {
      // ignore transient config update failures
    }
  }

  private getSession(): Promise<LiveMusicProxySession> {
    if (!this.sessionPromise) this.sessionPromise = this.connect();
    return this.sessionPromise;
  }

  private connect(): Promise<LiveMusicProxySession> {
    this.connectionError = false;
    this.isIntentionallyStopping = false;
    this.isSessionSetupLogged = false;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live-music`;

    this.sessionPromise = new Promise<LiveMusicProxySession>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      let isReady = false;

      const sendJson = (payload: unknown) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      };

      const proxySession: LiveMusicProxySession = {
        setWeightedPrompts: async ({ weightedPrompts }) => {
          sendJson({ type: 'setWeightedPrompts', weightedPrompts });
        },
        setMusicGenerationConfig: async ({ musicGenerationConfig, resetAfterConfig }) => {
          sendJson({ type: 'setMusicGenerationConfig', musicGenerationConfig, resetAfterConfig });
        },
        resetContext: () => sendJson({ type: 'resetContext' }),
        sendRealtimeInput: async (inputs) => {
          sendJson({ type: 'sendRealtimeInput', inputs });
        },
        play: () => sendJson({ type: 'play' }),
        pause: () => sendJson({ type: 'pause' }),
        stop: () => sendJson({ type: 'stop' }),
        close: () => {
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        },
      };

      ws.onmessage = async (event) => {
        let msg: {
          type?: string;
          setupComplete?: unknown;
          filteredPrompt?: { text?: string; filteredReason?: string };
          audioChunks?: AudioChunk[];
          message?: string;
        };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          isReady = true;
          resolve(proxySession);
          return;
        }

        if (msg.type === 'setupComplete') {
          if (!this.isSessionSetupLogged) {
            this.connectionError = false;
            this.isRestarting = false;
            this.isSessionSetupLogged = true;
            logService.addLog(this.model, 'GENERATIVE', 'Session Active', 'Equine Wellness Acoustic 48kHz Session Online.');

            if (this.activeSeeds.length > 0) {
              this.syncActiveSeeds(this.activeSeeds);
            }
          }
          return;
        }

        if (msg.type === 'filteredPrompt' && msg.filteredPrompt) {
          logService.addLog(this.model, 'GENERATIVE', 'Filtered Prompt', msg.filteredPrompt);
          return;
        }

        if (msg.type === 'audioChunks' && Array.isArray(msg.audioChunks) && msg.audioChunks.length > 0) {
          await this.processAudioChunks(msg.audioChunks);
          return;
        }

        if (msg.type === 'error') {
          const errorMessage = msg.message || 'Live Music session error.';
          logService.addLog(this.model, 'GENERATIVE', 'Session Error', errorMessage);
          if (!isReady) {
            this.connectionError = true;
            reject(new Error(errorMessage));
            return;
          }
          if (this.isIntentionallyStopping || this.isRestarting) return;
          this.connectionError = true;
          this.stop();
          this.dispatchEvent(new CustomEvent('session-error', { detail: errorMessage }));
          return;
        }

        if (msg.type === 'close') {
          if (!isReady) {
            reject(new Error('Live Music connection closed before initialization.'));
            return;
          }
          if (!this.isIntentionallyStopping && !this.isRestarting && this.playbackState !== 'stopped') {
            this.stop();
          }
        }
      };

      ws.onerror = () => {
        const errorMessage = 'WebSocket connection to Live Music server failed.';
        logService.addLog(this.model, 'GENERATIVE', 'Session Error', errorMessage);
        if (!isReady) {
          this.connectionError = true;
          reject(new Error(errorMessage));
          return;
        }
        if (this.isIntentionallyStopping || this.isRestarting) return;
        this.connectionError = true;
        this.stop();
        this.dispatchEvent(new CustomEvent('session-error', { detail: errorMessage }));
      };

      ws.onclose = () => {
        if (!isReady) {
          reject(new Error('Live Music connection closed.'));
          return;
        }
        if (!this.isIntentionallyStopping && !this.isRestarting && this.playbackState !== 'stopped') {
          this.stop();
        }
      };
    });

    return this.sessionPromise;
  }

  private setPlaybackState(state: PlaybackState) {
    this.playbackState = state;
    this.dispatchEvent(new CustomEvent('playback-state-changed', { detail: state }));
  }

  private async processAudioChunks(audioChunks: AudioChunk[]) {
    if (this.playbackState === 'paused' || this.playbackState === 'stopped') return;
    const chunk = audioChunks[0];
    if (!chunk?.data) return;

    this.emitSeed(chunk.data);

    try {
      const audioBuffer = await decodeAudioData(decode(chunk.data), this.audioContext, 48000, 2);
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.outputNode);
      if (this.extraDestination) source.connect(this.extraDestination);

      if (this.nextStartTime === 0) {
        this.nextStartTime = this.audioContext.currentTime + this.bufferTime;
        setTimeout(() => {
          if (this.playbackState !== 'stopped') this.setPlaybackState('playing');
        }, this.bufferTime * 1000);
      }
      if (this.nextStartTime < this.audioContext.currentTime) {
        this.setPlaybackState('loading');
        this.nextStartTime = 0;
        return;
      }
      source.start(this.nextStartTime);
      this.nextStartTime += audioBuffer.duration;
    } catch {
      // ignore decode glitches on individual chunks
    }
  }

  public get activePrompts() {
    return Array.from(this.prompts.values()).filter((p) => p.active !== false && Math.abs(p.weight) > 0.05);
  }

  public setProtocol(protocol: string | null) {
    this.activeProtocol = protocol;
    this.setWeightedPrompts(this.prompts);
  }

  private getPhaseDescription(): string {
    switch (this.activeProtocol) {
      case 'Stall Settling':
        return 'STALL SETTLING: Very sparse, unhurried nylon-string harp arpeggios, soft felt-piano chords, spacious wooden barn stillness.';
      case 'Grooming & Bonding':
        return 'GROOMING & BONDING: Warm conversational nylon harp, mellow sustained viola harmonies, gentle felt-piano chords in C major pentatonic.';
      case 'Deep Rest':
        return 'DEEP PARASYMPATHETIC REST: Soft sustained low cello and viola harmonies, ultra-gentle damped felt piano, slow breathing cadence.';
      case 'Twilight Barn':
        return 'TWILIGHT BARN: Warm wooden room resonance, delicate acoustic harp overtones, grounding low string pedal tones.';
      case 'Equine Bodywork':
        return 'EQUINE BODYWORK: Completely even, flat dynamics, predictable smooth phrasing, zero sudden changes.';
      default:
        return 'EQUINE WELLNESS: Calm, unhurried 56 BPM acoustic composition in C major pentatonic with warm natural room resonance.';
    }
  }

  private getHarmonicDescription(): string {
    if (this.harmonicVibe < 0.25) return 'Deep Grounded Low Cello & Warm Viola Pedal Tones';
    if (this.harmonicVibe < 0.55) return 'Balanced C Major Pentatonic (Harp, Felt Piano & Strings)';
    if (this.harmonicVibe < 0.8) return 'Warm Gentle Nylon Harp Arpeggios & Felt-Piano Chords';
    return 'Open Consonance, Airy Acoustic Room Resonance, Soft Overtones';
  }

  private getStyleInstruction(): string {
    const scaleEnum = this.resolveScaleEnum();
    const scaleLabel = this.keyScaleActive ? `${this.currentKey} ${this.currentScale} (${scaleEnum})` : 'OPEN CONSONANT PENTATONIC';

    let base = `INSTRUMENTAL ONLY, NO VOCALS. GENRE: ${this.currentGenre}. MOOD: ${this.currentMood}. TONALITY: ${this.pentatonicFocus}, ${scaleLabel}. TEMPO: ${this.bpm} BPM (slow, unhurried half-time pulse). `;
    base += `HARMONIC VOICING: ${this.getHarmonicDescription()}. `;
    base += `WELLNESS SCENE: ${this.getPhaseDescription()} `;
    base +=
      'ACOUSTIC PALETTE & PHRASING: Warm, gentle nylon-string acoustic harp arpeggios layered over soft, sustained low cello and viola harmonies with subtle felt-piano chords in C major pentatonic. Smooth, predictable phrasing with completely even, gentle dynamics and natural warm wooden barn room resonance, encouraging slow breathing and calm parasympathetic rest. ';

    if (this.negativeFilterEnabled) {
      base +=
        'STRICT EXCLUSIONS (NEVER INCLUDE): vocals, singing, humming, percussion, drums, cymbals, snare, kick drum, hi-hats, sudden volume swells, crescendos, sharp high-frequency transients, harsh attack, distortion, heavy sub-bass rumble, brass, or electronic synths. ';
    }

    return base;
  }

  public async injectAudioSeed(base64Data: string) {
    if (!this.session) return;
    try {
      await this.session.sendRealtimeInput([{ mimeType: 'audio/pcm;rate=48000', data: base64Data }]);
      logService.addLog(this.model, 'GENERATIVE', 'Seed Injection', 'Grounding model in specific latent state.');
    } catch (e: any) {
      logService.addLog(this.model, 'GENERATIVE', 'Seed Error', e.message);
    }
  }

  public async syncActiveSeeds(seeds: LatentSeed[]) {
    this.activeSeeds = seeds;

    if (!this.session || seeds.length === 0) return;
    try {
      const inputs = seeds
        .map((s) => {
          if (!s.audioTokenData) return null;
          return { mimeType: 'audio/pcm;rate=48000', data: s.audioTokenData };
        })
        .filter((i): i is { mimeType: string; data: string } => i !== null);

      if (inputs.length > 0) {
        await this.session.sendRealtimeInput(inputs);
        logService.addLog(this.model, 'GENERATIVE', 'Active Loop Sync', `Grounding model with ${inputs.length} latent seeds.`);
      }
    } catch (e: any) {
      logService.addLog(this.model, 'GENERATIVE', 'Loop Sync Error', e.message);
    }
  }

  public readonly setWeightedPrompts = throttle(async (prompts: Map<string, Prompt>) => {
    this.prompts = prompts;
    if (this.activePrompts.length === 0 && this.playbackState !== 'stopped') return;
    if (!this.session || this.connectionError) return;

    const weightedPrompts = this.activePrompts.map((p) => {
      const index = parseInt(p.promptId.split('-')[1], 10);
      const magnitude = Math.abs(p.weight);
      let prefix = '(ATMOSPHERE)';
      if (index < 3) prefix = '(ACOUSTIC_HARMONY)';
      else if (index < 5) prefix = '(MELODY)';

      const text = p.weight < 0 ? `(EXCLUDE / AVOID) ${p.text}` : `${prefix} ${p.text}`;
      return { text, weight: magnitude };
    });

    const globalStyle = this.getStyleInstruction();
    weightedPrompts.push({ text: `(STYLE_GUIDE) ${globalStyle}`, weight: 1.8 });

    try {
      if (this.session && !this.connectionError) {
        await this.session.setWeightedPrompts({ weightedPrompts });
        logService.addLog(this.model, 'GENERATIVE', 'Context Update', {
          scene: this.activeProtocol || 'MANUAL',
          scale: this.resolveScaleEnum(),
          bpm: this.bpm,
          density: this.density,
          brightness: this.brightness,
          guidance: this.guidance,
          temperature: this.temperature,
          subRumbleCutHz: this.subRumbleCutHz,
          transientSoftenerHz: this.transientSoftenerHz,
          roomResonance: this.roomResonance,
          promptsCount: weightedPrompts.length,
        });
      }
    } catch {
      // ignore transient prompt update failures
    }
  }, 100);

  public async play() {
    this.setPlaybackState('loading');
    try {
      this.session = await this.getSession();
      await this.sendMusicGenerationConfig(false);
      await this.setWeightedPrompts(this.prompts);
      await this.audioContext.resume();
      this.session.play();
      this.outputNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      this.outputNode.gain.linearRampToValueAtTime(1, this.audioContext.currentTime + 1.8);
    } catch (e: any) {
      this.stop();
      throw e;
    }
  }

  public stop() {
    this.isIntentionallyStopping = true;
    if (this.structuralResetTimer) {
      clearTimeout(this.structuralResetTimer);
      this.structuralResetTimer = null;
    }
    if (this.session) {
      try {
        this.session.stop();
      } catch {
        // ignore
      }
      try {
        this.session.close();
      } catch {
        // ignore
      }
    } else if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
    }
    this.setPlaybackState('stopped');
    this.nextStartTime = 0;
    this.session = null;
    this.sessionPromise = null;
    this.ws = null;
  }

  public async playPause() {
    if (this.playbackState === 'playing') {
      this.pause();
      return;
    }
    return this.play();
  }

  private pause() {
    if (this.session) this.session.pause();
    this.setPlaybackState('paused');
    this.outputNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.8);
  }

  public async restart() {
    this.stop();
    await new Promise((r) => setTimeout(r, 1200));
    await this.play();
  }
}
