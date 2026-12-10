/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement, svg } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';

import './PromptController';
import './PlayPauseButton';
import './StopButton';
import './LiveLogSidebar';
import './LiveEqualizer';
import './LatentHistory';
import './HarmonicSlider';
import './MidiParamKnob';
import './AcousticSpacePad';
import './BreathPacer';
import './PentatonicLattice';

import { MidiDispatcher } from '../utils/MidiDispatcher';
import { AUDIO_PARAMS } from '../utils/Safety';
import type { PlaybackState, Prompt, LatentSeed, ConditioningDspChangeDetail, LyriaParamChangeDetail } from '../types';
import { LatentHistory } from './LatentHistory';

const MIDI_MAP_STORAGE_KEY = 'equine_midi_cc_map_v1';

@customElement('prompt-dj-midi')
export class PromptDjMidi extends LitElement {
  static styles = css`
    :host {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      isolation: isolate;
      background: transparent;
      color: var(--color-text, #ede7dc);
      font-family: var(--font-ui, 'Plus Jakarta Sans', sans-serif);
      padding: 0;
      overflow: hidden;
    }

    /* Clean 3-Zone Top Bar */
    #top-bar {
      width: 100%;
      min-height: 60px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.5rem 1.25rem;
      background: rgba(17, 18, 16, 0.94);
      backdrop-filter: blur(18px);
      z-index: 1000;
      border-bottom: 1px solid rgba(237, 231, 220, 0.1);
      flex-shrink: 0;
      transition: opacity 0.25s ease, transform 0.25s ease;
      gap: 2rem;
    }

    .brand-wordmark {
      font-family: var(--font-display, 'Fraunces', Georgia, serif);
      font-size: 1.15rem;
      font-weight: 600;
      color: #ede7dc;
      letter-spacing: -0.01em;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .nav-center {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      flex-shrink: 0;
    }

    .nav-right {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex-shrink: 0;
    }

    .transport-group {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-right: 0.65rem;
      border-right: 1px solid rgba(237, 231, 220, 0.1);
    }

    .bpm-control {
      display: flex;
      align-items: center;
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.14);
      border-radius: 6px;
      height: 30px;
      overflow: hidden;
    }

    .bpm-btn {
      background: transparent;
      border: none;
      color: #a69e90;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      padding: 0 9px;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .bpm-btn:hover {
      color: #ede7dc;
      background: rgba(237, 231, 220, 0.08);
    }

    .bpm-val {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.76rem;
      font-weight: 600;
      color: #d4a359;
      padding: 0 6px;
      white-space: nowrap;
    }

    .session-timer {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 8px;
      height: 30px;
      background: rgba(237, 231, 220, 0.03);
      border: 1px solid rgba(237, 231, 220, 0.1);
      border-radius: 6px;
    }

    .timer-val {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.74rem;
      font-weight: 600;
      color: #ede7dc;
    }

    .timer-ctrl-btn {
      background: transparent;
      border: none;
      color: #a69e90;
      width: 20px;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      cursor: pointer;
      padding: 0;
    }
    .timer-ctrl-btn:hover {
      color: #ede7dc;
      background: rgba(237, 231, 220, 0.08);
    }
    .timer-ctrl-btn svg {
      width: 12px;
      height: 12px;
      fill: currentColor;
    }

    .scene-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      background: rgba(237, 231, 220, 0.04);
      padding: 3px;
      border-radius: 7px;
      border: 1px solid rgba(237, 231, 220, 0.1);
    }

    button.scene-btn {
      font-size: 0.7rem;
      font-weight: 500;
      padding: 5px 10px;
      border: none;
      background: transparent;
      color: #a69e90;
      cursor: pointer;
      border-radius: 5px;
      transition: all 0.16s ease;
      white-space: nowrap;
      flex-shrink: 0;
    }
    button.scene-btn:hover {
      color: #ede7dc;
    }
    button.scene-btn.active {
      background: #d4a359;
      color: #111210;
      font-weight: 600;
    }

    .bar-btn {
      background: rgba(237, 231, 220, 0.05);
      border: 1px solid rgba(237, 231, 220, 0.14);
      color: #ede7dc;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .bar-btn:hover {
      border-color: rgba(212, 163, 89, 0.55);
      background: rgba(212, 163, 89, 0.1);
    }
    .bar-btn.active {
      background: rgba(127, 166, 138, 0.2);
      border-color: #7fa68a;
      color: #ede7dc;
    }
    .bar-btn.primary {
      background: #d4a359;
      border-color: #d4a359;
      color: #111210;
      font-weight: 600;
    }
    .bar-btn.primary:hover {
      background: #dfb370;
    }
    .bar-btn:disabled,
    .btn-small:disabled {
      opacity: 0.55;
      cursor: progress;
    }

    .icon-btn {
      width: 30px;
      height: 30px;
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.12);
      color: #a69e90;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.16s ease;
      padding: 0;
    }
    .icon-btn:hover {
      color: #ede7dc;
      border-color: rgba(212, 163, 89, 0.5);
    }
    .icon-btn svg {
      width: 14px;
      height: 14px;
      fill: currentColor;
    }

    select.midi-select {
      background: #181916;
      border: 1px solid rgba(127, 166, 138, 0.5);
      color: #ede7dc;
      font-size: 0.72rem;
      padding: 5px 8px;
      border-radius: 6px;
      max-width: 160px;
      cursor: pointer;
    }

    /* Main Workspace Layout */
    #main-layout {
      flex: 1;
      display: flex;
      width: 100%;
      position: relative;
      z-index: 10;
      overflow: hidden;
    }

    #log-sidebar {
      width: 300px;
      background: rgba(17, 18, 16, 0.96);
      border-right: 1px solid rgba(237, 231, 220, 0.1);
      display: flex;
      flex-direction: column;
      backdrop-filter: blur(24px);
      transition: margin-left 0.25s ease;
      flex-shrink: 0;
      z-index: 1100;
    }
    #log-sidebar.hidden {
      margin-left: -300px;
      pointer-events: none;
    }

    #grid-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 1.25rem 1.5rem 2rem;
      gap: 1.25rem;
      overflow-y: auto;
      position: relative;
      max-width: 1440px;
      margin: 0 auto;
      width: 100%;
    }

    /* Workspace Hero / Session Brief Strip */
    .session-brief {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5rem;
      padding: 1rem 1.25rem;
      background: rgba(24, 25, 22, 0.86);
      border: 1px solid rgba(237, 231, 220, 0.1);
      border-radius: 12px;
      flex-wrap: wrap;
    }

    .brief-copy {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-width: 68ch;
    }

    .brief-title {
      font-family: var(--font-display, 'Fraunces', Georgia, serif);
      font-size: 1.35rem;
      font-weight: 600;
      color: #ede7dc;
      margin: 0;
      text-wrap: balance;
    }

    .brief-meta {
      font-size: 0.78rem;
      color: #a69e90;
      line-height: 1.5;
    }

    .brief-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Single-Elevation Structural Panels */
    .panel {
      width: 100%;
      background: rgba(24, 25, 22, 0.84);
      border: 1px solid rgba(237, 231, 220, 0.1);
      padding: 1.15rem 1.25rem;
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 0.65rem;
      border-bottom: 1px solid rgba(237, 231, 220, 0.08);
      gap: 12px;
      flex-wrap: wrap;
    }

    .panel-title-wrap {
      display: flex;
      align-items: baseline;
      gap: 10px;
      flex-wrap: wrap;
    }

    .panel-title {
      font-size: 0.88rem;
      font-weight: 600;
      color: #ede7dc;
      margin: 0;
    }

    .panel-sub {
      font-size: 0.72rem;
      color: #a69e90;
    }

    .panel-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .stems-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 12px;
    }

    .creative-row {
      display: grid;
      grid-template-columns: 1fr 0.9fr 1.3fr;
      gap: 1.25rem;
      align-items: stretch;
    }

    .rack-row {
      display: grid;
      grid-template-columns: 1.55fr 1fr;
      gap: 1.25rem;
      align-items: stretch;
    }

    .knobs-rack {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 12px;
      align-items: start;
    }

    .guard-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding-top: 0.75rem;
      border-top: 1px solid rgba(237, 231, 220, 0.08);
      flex-wrap: wrap;
    }

    .control-group {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }

    .btn-small {
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.12);
      color: #a69e90;
      font-size: 0.7rem;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }
    .btn-small:hover {
      color: #ede7dc;
      border-color: rgba(237, 231, 220, 0.28);
    }
    .btn-small.active {
      background: rgba(127, 166, 138, 0.22);
      color: #ede7dc;
      border-color: #7fa68a;
    }
    select.studio-select {
      background: #141512;
      border: 1px solid rgba(237, 231, 220, 0.14);
      color: #ede7dc;
      font-size: 0.72rem;
      padding: 5px 8px;
      border-radius: 6px;
      cursor: pointer;
    }

    @media (max-width: 1280px) {
      #top-bar {
        flex-wrap: wrap;
        gap: 0.75rem;
      }
      .stems-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .creative-row {
        grid-template-columns: 1fr 1fr;
      }
      .rack-row {
        grid-template-columns: 1fr;
      }
      .knobs-rack {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 780px) {
      .stems-grid,
      .creative-row,
      .knobs-rack {
        grid-template-columns: 1fr;
      }
      .scene-tabs {
        display: none;
      }
    }
  `;

  @property({ type: Object }) public prompts: Map<string, Prompt> = new Map();
  @property({ type: String }) public playbackState: PlaybackState = 'stopped';
  @property({ type: Number }) public sessionMinutes = 0;
  @property({ type: Number }) public bpm = 56;
  @property({ type: Boolean }) public curatingStrings = false;
  @property({ type: Boolean }) public curatingMelodic = false;
  @property({ type: Boolean }) public composingArrangement = false;

  @state() public audioLevel = 0;
  @state() private activeScene: string | null = 'Sparse Strings';
  @state() private showLogs = false;
  @state() private hoveredPromptId: string | null = null;
  @state() private timerActive = false;
  @state() private keyScaleActive = true;
  @state() private harmonicVibe = 0.45;
  @state() private arrangementStyle = 'Timber Sanctuary';

  // Lyria RealTime & Acoustic Conditioning Parameters (defaults from AUDIO_PARAMS, utils/Safety.ts)
  @state() private density = AUDIO_PARAMS.density.defaultValue;
  @state() private brightness = AUDIO_PARAMS.brightness.defaultValue;
  @state() private guidance = AUDIO_PARAMS.guidance.defaultValue;
  @state() private temperature = AUDIO_PARAMS.temperature.defaultValue;
  @state() private subRumbleCutHz = AUDIO_PARAMS.subRumbleCutHz.defaultValue;
  @state() private transientSoftenerHz = AUDIO_PARAMS.transientSoftenerHz.defaultValue;
  @state() private dynamicEvenness = AUDIO_PARAMS.dynamicEvenness.defaultValue;
  @state() private roomResonance = AUDIO_PARAMS.roomResonance.defaultValue;

  // Tier-1: master volume (0..1 digital gain) + calibration badge (set from index.tsx)
  @property({ type: Number }) public masterVolume = 1;
  @property({ type: String }) public calibrationLabel = 'Level UNCALIBRATED';

  // Tier-2 frozen verification path (locked player; set from index.tsx)
  @property({ type: String }) public frozenLabel = 'No frozen file loaded';
  @state() private frozenDurationSec = 30;
  @state() private frozenBusy = false;

  // Tier-3 study session panel (set from index.tsx)
  @property({ type: Boolean }) public studyActive = false;
  @property({ type: String }) public studyLabel = 'No study session';
  @state() private syncFlash = false;
  @state() private studyHorseId = '';
  @state() private studyOperatorId = '';
  @state() private studyCondition = 'BLINDED-A';
  @state() private studyObservation = '';

  @state() private muteDrums = true;
  @state() private muteBass = false;
  @state() private negativeFilterEnabled = true;
  @state() private activeScaleLabel = 'C_MAJOR_A_MINOR';

  // Web MIDI State
  @state() private midiDispatcher: MidiDispatcher = new MidiDispatcher();
  @state() private midiInputs: string[] = [];
  @state() private activeMidiId = '';
  @state() private showMidiCC = false;
  @state() private ccMappings: Record<string, number> = {
    subRumble: 20,
    transientSoftener: 21,
    dynamicEvenness: 22,
    roomResonance: 23,
    guidance: 24,
    temperature: 25,
  };

  private _timerIntervalId: ReturnType<typeof setInterval> | null = null;

  @query('latent-history') private historyComponent!: LatentHistory;

  connectedCallback() {
    super.connectedCallback();
    this.loadSavedMidiMappings();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.pauseTimer();
  }

  private loadSavedMidiMappings() {
    try {
      const raw = localStorage.getItem(MIDI_MAP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.ccMappings = { ...this.ccMappings, ...parsed };
        }
      }
    } catch {
      // ignore invalid storage
    }
  }

  private saveMidiMappings() {
    try {
      localStorage.setItem(MIDI_MAP_STORAGE_KEY, JSON.stringify(this.ccMappings));
    } catch {
      // ignore storage failure
    }
  }

  private async connectMidi() {
    try {
      const inputs = await this.midiDispatcher.getMidiAccess();
      this.midiInputs = inputs;
      this.showMidiCC = true;

      if (inputs.length > 0) {
        this.activeMidiId = this.midiDispatcher.activeMidiInputId || inputs[0];
        const name = this.midiDispatcher.getDeviceName(this.activeMidiId) || 'MIDI Controller';
        (this as unknown as HTMLElement).dispatchEvent(
          new CustomEvent('studio-notice', { detail: `MIDI connected: ${name}. Click any CC badge to learn.` }),
        );
      } else {
        (this as unknown as HTMLElement).dispatchEvent(
          new CustomEvent('studio-notice', {
            detail: 'Web MIDI enabled. Plug in a MIDI knob controller and click any CC badge to map.',
          }),
        );
      }
    } catch (err: unknown) {
      this.showMidiCC = true;
      const message = err instanceof Error ? err.message : 'Web MIDI is unavailable in this browser.';
      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('studio-notice', { detail: message }));
    }
  }

  private handleMidiDeviceChange(e: Event) {
    const id = (e.target as HTMLSelectElement).value;
    this.activeMidiId = id;
    this.midiDispatcher.activeMidiInputId = id;
  }

  private handleParamCcLearned(e: CustomEvent<{ paramId: string; cc: number }>) {
    const { paramId, cc } = e.detail;
    this.ccMappings = { ...this.ccMappings, [paramId]: cc };
    this.saveMidiMappings();
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('studio-notice', { detail: `Mapped ${paramId} to MIDI CC ${cc}` }),
    );
  }

  private handlePromptCcLearned(e: CustomEvent<{ promptId: string; cc: number }>) {
    const { promptId, cc } = e.detail;
    const prompt = this.prompts.get(promptId);
    if (prompt) {
      prompt.cc = cc;
      this.prompts = new Map(this.prompts);
    }
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('studio-notice', { detail: `Mapped acoustic layer to MIDI CC ${cc}` }),
    );
  }

  private handleKnobParamChange(e: CustomEvent<{ paramId: string; value: number; source?: string }>) {
    const { paramId, value } = e.detail;
    const source = e.detail.source ?? 'control';
    switch (paramId) {
      case 'subRumble':
        this.subRumbleCutHz = value;
        this.dispatchConditioningDsp('subRumbleCutHz', value, source);
        break;
      case 'transientSoftener':
        this.transientSoftenerHz = value;
        this.dispatchConditioningDsp('transientSoftenerHz', value, source);
        break;
      case 'dynamicEvenness':
        this.dynamicEvenness = value;
        this.dispatchConditioningDsp('dynamicEvenness', value, source);
        break;
      case 'roomResonance':
        this.roomResonance = value;
        this.dispatchConditioningDsp('roomResonance', value, source);
        break;
      case 'guidance':
        this.guidance = value;
        this.dispatchLyriaParam('guidance', value, source);
        break;
      case 'temperature':
        this.temperature = value;
        this.dispatchLyriaParam('temperature', value, source);
        break;
    }
  }

  private handleSpacePadChange(e: CustomEvent<{ x: number; y: number }>) {
    const { x, y } = e.detail;
    this.density = Number((0.18 + x * 0.45).toFixed(2));
    this.roomResonance = Number((0.15 + x * 0.75).toFixed(2));
    this.brightness = Number((0.18 + y * 0.42).toFixed(2));
    this.transientSoftenerHz = Math.round(2400 + y * 5200);

    this.dispatchLyriaParam('density', this.density);
    this.dispatchLyriaParam('brightness', this.brightness);
    this.dispatchConditioningDsp('roomResonance', this.roomResonance);
    this.dispatchConditioningDsp('transientSoftenerHz', this.transientSoftenerHz);
  }

  private handleBreathSway(e: CustomEvent<number>) {
    const norm = e.detail; // 0..1 gentle breathing wave
    const modulatedCutoff = Math.round(this.transientSoftenerHz * (0.9 + norm * 0.14));
    this.dispatchConditioningDsp('transientSoftenerHz', modulatedCutoff);
  }

  private setScene(scene: string) {
    this.activeScene = this.activeScene === scene ? null : scene;

    let pressure = 0.35;
    if (this.activeScene) {
      switch (this.activeScene) {
        case 'Sparse Strings':
          pressure = 0.25;
          this.density = 0.28;
          this.brightness = 0.3;
          this.roomResonance = 0.45;
          this.dynamicEvenness = AUDIO_PARAMS.dynamicEvenness.defaultValue;
          this.transientSoftenerHz = 4600;
          break;
        case 'Warm Interplay':
          pressure = 0.45;
          this.density = 0.42;
          this.brightness = 0.38;
          this.roomResonance = 0.4;
          this.dynamicEvenness = AUDIO_PARAMS.dynamicEvenness.defaultValue;
          this.transientSoftenerHz = 5400;
          break;
        case 'Low Density':
          pressure = 0.2;
          this.density = 0.24;
          this.brightness = 0.24;
          this.roomResonance = 0.55;
          this.dynamicEvenness = AUDIO_PARAMS.dynamicEvenness.defaultValue;
          this.transientSoftenerHz = 3600;
          break;
        case 'Timber Twilight':
          pressure = 0.4;
          this.density = 0.35;
          this.brightness = 0.32;
          this.roomResonance = 0.65;
          this.dynamicEvenness = AUDIO_PARAMS.dynamicEvenness.defaultValue;
          this.transientSoftenerHz = 4400;
          break;
        case 'Sustained Bed':
          pressure = 0.3;
          this.density = 0.32;
          this.brightness = 0.28;
          this.dynamicEvenness = 0.95;
          this.transientSoftenerHz = 4000;
          break;
      }
      this.dispatchLyriaParam('density', this.density);
      this.dispatchLyriaParam('brightness', this.brightness);
      this.dispatchConditioningDsp('roomResonance', this.roomResonance);
      this.dispatchConditioningDsp('transientSoftenerHz', this.transientSoftenerHz);
      this.dispatchConditioningDsp('dynamicEvenness', this.dynamicEvenness);
    }

    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('velvet-changed', { detail: pressure }));
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('protocol-changed', { detail: this.activeScene }));
  }

  private dispatchSelect(name: string, value: string) {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent(`${name}-changed`, { detail: value }));
  }

  private dispatchLyriaParam(param: string, value: unknown, source = 'control') {
    const detail: LyriaParamChangeDetail = { param, value, source };
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('lyria-config-changed', { detail }));
  }

  private dispatchConditioningDsp(param: string, value: number, source = 'control') {
    const detail: ConditioningDspChangeDetail = { param, value, source };
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('conditioning-dsp-changed', { detail }));
  }

  private handleHarmonicChange(e: CustomEvent) {
    this.harmonicVibe = e.detail;
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('harmonic-vibe-changed', { detail: this.harmonicVibe }));
  }

  private handleActiveSeedsChanged(e: CustomEvent<LatentSeed[]>) {
    const seeds = e.detail;
    if (seeds.length > 0) {
      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('active-seeds-updated', { detail: seeds }));

      const latestSeed = seeds[seeds.length - 1];
      const newMap = new Map<string, Prompt>();
      latestSeed.prompts.forEach((p) => newMap.set(p.promptId, { ...p }));
      this.prompts = newMap;
      this.requestUpdate();
    }
  }

  private toggleTimer() {
    if (this.timerActive) this.pauseTimer();
    else this.startTimer();
  }

  private startTimer() {
    if (this._timerIntervalId) return;
    this.timerActive = true;
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('timer-changed', { detail: { action: 'start', sessionMinutes: this.sessionMinutes } }));
    this._timerIntervalId = setInterval(() => {
      this.sessionMinutes += 1 / 60;
    }, 1000);
  }

  private pauseTimer() {
    this.timerActive = false;
    if (this._timerIntervalId) {
      clearInterval(this._timerIntervalId);
      this._timerIntervalId = null;
    }
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('timer-changed', { detail: { action: 'pause', sessionMinutes: this.sessionMinutes } }));
  }

  private stopTimer() {
    this.pauseTimer();
    this.sessionMinutes = 0;
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('timer-changed', { detail: { action: 'reset', sessionMinutes: 0 } }));
  }

  public pushSeed(seed: LatentSeed) {
    if (this.historyComponent) {
      this.historyComponent.addSeed(seed);
    }
  }

  public setScaleEnumLabel(label: string) {
    this.activeScaleLabel = label;
  }

  private updateBpm(delta: number, e?: MouseEvent) {
    const step = e?.shiftKey ? delta * 4 : delta;
    this.bpm = Math.max(40, Math.min(96, this.bpm + step));
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('bpm-changed', { detail: this.bpm }));
  }

  render() {
    const allPrompts = Array.from(this.prompts.values());
    const min = Math.floor(this.sessionMinutes);
    const sec = Math.floor((this.sessionMinutes - min) * 60);

    return html`
      <header id="top-bar">
        <span class="brand-wordmark">Abyssal Motion</span>

        <div class="nav-center">
          <div class="transport-group">
            <play-pause-button
              .playbackState=${this.playbackState}
              @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('play-pause'))}
              title="Play or Pause Acoustic Stream"
            ></play-pause-button>
            <stop-button
              @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('stop'))}
              title="Stop Stream"
            ></stop-button>
            <button
              type="button"
              class="icon-btn"
              @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('reset-engine'))}
              title="Reset Audio Engine"
            >
              ${svg`<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>`}
            </button>
          </div>

          <div class="bpm-control" title="Tempo setpoint (Shift+Click +/-4). Below 60 BPM the generation API receives 60 with half-time prompting; delivered tempo unmeasured.">
            <button type="button" class="bpm-btn" @click=${(e: MouseEvent) => this.updateBpm(-1, e)}>-</button>
            <span class="bpm-val">${this.bpm} BPM</span>
            <button type="button" class="bpm-btn" @click=${(e: MouseEvent) => this.updateBpm(1, e)}>+</button>
          </div>

          <div class="scene-tabs" role="group" aria-label="Creative Presets">
            ${['Sparse Strings', 'Warm Interplay', 'Low Density', 'Timber Twilight', 'Sustained Bed'].map(
              (scene) => html`
                <button
                  type="button"
                  class="scene-btn ${this.activeScene === scene ? 'active' : ''}"
                  @click=${() => this.setScene(scene)}
                >
                  ${scene}
                </button>
              `,
            )}
          </div>

          <div class="session-timer" title="Session Timer">
            <span class="timer-val">${min}:${sec.toString().padStart(2, '0')}</span>
            <button type="button" class="timer-ctrl-btn" @click=${this.toggleTimer} title=${this.timerActive ? 'Pause Timer' : 'Start Timer'}>
              ${this.timerActive
                ? svg`<svg viewBox="0 0 24 24"><path d="M14,19H18V5H14M6,19H10V5H6V19Z"/></svg>`
                : svg`<svg viewBox="0 0 24 24"><path d="M8,5.14V19.14L19,12.14L8,5.14Z"/></svg>`}
            </button>
            <button type="button" class="timer-ctrl-btn" @click=${this.stopTimer} title="Reset Timer">
              <svg viewBox="0 0 24 24"><path d="M18,18H6V6H18V18Z" /></svg>
            </button>
          </div>
        </div>

        <div class="nav-right">
          ${this.midiInputs.length > 0
            ? html`
                <select class="midi-select" @change=${this.handleMidiDeviceChange} aria-label="Select MIDI Input">
                  ${this.midiInputs.map(
                    (id) => html`<option value=${id} ?selected=${id === this.activeMidiId}>${this.midiDispatcher.getDeviceName(id) || id}</option>`,
                  )}
                </select>
              `
            : ''}
          <button type="button" class="bar-btn ${this.midiInputs.length > 0 ? 'active' : ''}" @click=${this.connectMidi}>
            ${this.midiInputs.length > 0 ? 'MIDI Ready' : 'Connect MIDI'}
          </button>
          <button
            type="button"
            class="bar-btn ${this.showMidiCC ? 'active' : ''}"
            @click=${() => (this.showMidiCC = !this.showMidiCC)}
            title="Show or Hide MIDI CC Knob Bindings"
          >
            MIDI Map
          </button>
          <button type="button" class="bar-btn ${this.showLogs ? 'active' : ''}" @click=${() => (this.showLogs = !this.showLogs)}>
            Logs
          </button>
        </div>
      </header>

      <div id="main-layout">
        <div id="log-sidebar" class=${classMap({ hidden: !this.showLogs })}>
          <live-log-sidebar></live-log-sidebar>
        </div>

        <latent-history @active-seeds-changed=${this.handleActiveSeedsChanged}></latent-history>

        <main
          id="grid-area"
          @click=${() => {
            if (this.showLogs && window.innerWidth < 768) this.showLogs = false;
          }}
        >
          <!-- Session Overview & AI Acoustic Curation Strip -->
          <section class="session-brief">
            <div class="brief-copy">
              <h1 class="brief-title">Abyssal Motion Studio</h1>
              <div class="brief-meta">
                Instrumental generative audio · Pentatonic-prompted · ${this.bpm} BPM setpoint (API ≥60 below 60; delivered tempo unmeasured) · Percussion/vocals/transients/sub-bass avoided by prompt + DSP defaults, not guaranteed
              </div>
              <div class="brief-meta">
                Performance instrument — effects on horses have not been evaluated; not a veterinary treatment. Near horses: monitor, keep level modest, speaker out of reach, allow moving away, stop on stress signs.
              </div>
            </div>

            <div class="brief-actions">
              <select
                class="studio-select"
                aria-label="Mood Profile"
                @change=${(e: Event) => this.dispatchSelect('mood', (e.target as HTMLSelectElement).value)}
              >
                <option value="Serene & Grounding">Serene &amp; Grounding</option>
                <option value="Warm Twilight Rest">Warm Twilight Rest</option>
                <option value="Gentle Barn Awakening">Gentle Barn Awakening</option>
                <option value="Deep Sustained Calm">Deep Sustained Calm</option>
              </select>

              <select
                class="studio-select"
                aria-label="Arrangement Preset"
                @change=${(e: Event) => (this.arrangementStyle = (e.target as HTMLSelectElement).value)}
              >
                <option value="Timber Sanctuary">Timber Sanctuary</option>
                <option value="Sparse Strings">Sparse Strings</option>
                <option value="Warm Interplay">Warm Interplay</option>
                <option value="Low Density">Low Density</option>
                <option value="Timber Twilight">Timber Twilight</option>
                <option value="Sustained Bed">Sustained Bed</option>
              </select>

              <button
                type="button"
                class="bar-btn primary"
                ?disabled=${this.composingArrangement}
                @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('arrange-coherent', { detail: this.arrangementStyle }))}
              >
                ${this.composingArrangement ? 'Composing...' : 'Compose Arrangement'}
              </button>
            </div>
          </section>

          <!-- Tier-2 Frozen Verification Path: capture a live segment as a hashed WAV,
               or replay a frozen file through the locked player. No MIDI/curation here. -->
          <section class="panel" aria-label="Frozen verification playback">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <h2 class="panel-title">Frozen Verification Audio</h2>
                <span class="panel-sub">Locked player — the only path eligible for scientific verification. Live generation is never a trial dose.</span>
              </div>
            </div>
            <div class="guard-bar">
              <div class="control-group">
                <label class="panel-sub" for="frozen-file">Frozen WAV:</label>
                <input
                  id="frozen-file"
                  type="file"
                  accept="audio/wav,.wav"
                  aria-label="Load frozen WAV file"
                  @change=${async (e: Event) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (!file) return;
                    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('frozen-file-selected', { detail: file }));
                  }}
                />
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${this.frozenBusy}
                  title="Record the current live output for the selected duration, then download a hashed WAV + JSON manifest"
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('freeze-capture', { detail: this.frozenDurationSec }))}
                >
                  ${this.frozenBusy ? 'Capturing…' : 'Freeze current output'}
                </button>
                <select
                  aria-label="Freeze capture duration"
                  @change=${(e: Event) => (this.frozenDurationSec = Number((e.target as HTMLSelectElement).value))}
                >
                  <option value="30" ?selected=${this.frozenDurationSec === 30}>30 s</option>
                  <option value="60" ?selected=${this.frozenDurationSec === 60}>60 s</option>
                </select>
                <button
                  type="button"
                  class="btn-small"
                  title="Stop frozen playback"
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('frozen-stop'))}
                >
                  Stop frozen
                </button>
              </div>
              <span class="panel-sub">${this.frozenLabel}</span>
            </div>
            <div class="panel-sub">
              Freeze captures post-DSP audio (master volume baked in — recorded in the manifest). Verify any frozen file with
              <code>npm run verify:rig</code> before labelling tempo/scale; delivered tempo/pitch remain unmeasured until analyzed.
            </div>
          </section>

          <!-- Tier-3 Study Session: persistent ISO-timestamped logging (server JSONL + local export).
               Pseudonymise horse_id. Use blinded condition codes for trials. -->
          <section class="panel" aria-label="Study session logging">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <h2 class="panel-title">Study Session Log</h2>
                <span class="panel-sub">ISO + monotonic timestamps · server append-only JSONL · AI curation + seed injection blocked while active (deviations logged)</span>
              </div>
            </div>
            <div class="guard-bar">
              <div class="control-group">
                <input type="text" placeholder="horse_id (pseudonym)" aria-label="Pseudonymised horse ID" .value=${this.studyHorseId} @input=${(e: Event) => (this.studyHorseId = (e.target as HTMLInputElement).value)} />
                <input type="text" placeholder="operator_id" aria-label="Operator ID" .value=${this.studyOperatorId} @input=${(e: Event) => (this.studyOperatorId = (e.target as HTMLInputElement).value)} />
                <select aria-label="Condition code" @change=${(e: Event) => (this.studyCondition = (e.target as HTMLSelectElement).value)}>
                  <option value="BLINDED-A" ?selected=${this.studyCondition === 'BLINDED-A'}>BLINDED-A</option>
                  <option value="BLINDED-B" ?selected=${this.studyCondition === 'BLINDED-B'}>BLINDED-B</option>
                  <option value="SHAM-SILENCE" ?selected=${this.studyCondition === 'SHAM-SILENCE'}>SHAM-SILENCE</option>
                  <option value="FROZEN" ?selected=${this.studyCondition === 'FROZEN'}>FROZEN</option>
                  <option value="LIVE-STUDIO" ?selected=${this.studyCondition === 'LIVE-STUDIO'}>LIVE-STUDIO</option>
                </select>
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${this.studyActive}
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-start', { detail: { horseId: this.studyHorseId, operatorId: this.studyOperatorId, conditionCode: this.studyCondition } }))}
                >
                  Start session
                </button>
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${!this.studyActive}
                  title="Flash + click sync marker for video/ECG/SPL alignment; logged with wall + monotonic time"
                  @click=${() => {
                    this.syncFlash = true;
                    setTimeout(() => (this.syncFlash = false), 250);
                    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-sync'));
                  }}
                >
                  Sync marker
                </button>
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${!this.studyActive}
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-stop', { detail: { reason: 'operator-stop' } }))}
                >
                  Stop &amp; export
                </button>
                <button type="button" class="btn-small" @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-export', { detail: { format: 'json' } }))}>Export JSON</button>
                <button type="button" class="btn-small" @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-export', { detail: { format: 'csv' } }))}>Export CSV</button>
              </div>
              <span class="panel-sub">${this.studyLabel}</span>
            </div>
            <div class="guard-bar">
              <div class="control-group">
                <input type="text" placeholder="observation note (ethogram code + free text)" aria-label="Ethogram observation note" .value=${this.studyObservation} @input=${(e: Event) => (this.studyObservation = (e.target as HTMLInputElement).value)} />
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${!this.studyActive}
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-observation', { detail: { note: this.studyObservation } }))}
                >
                  Log observation
                </button>
                <label class="panel-sub" for="slm-file">SLM log:</label>
                <input
                  id="slm-file"
                  type="file"
                  accept=".csv,.json,.txt,text/csv,application/json,text/plain"
                  aria-label="Import sound level meter log file"
                  @change=${(e: Event) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('study-slm-selected', { detail: file }));
                  }}
                />
              </div>
              <span class="panel-sub">Rendered audio: use Freeze (above) during a session — its SHA-256 is logged here.</span>
            </div>
            ${this.syncFlash ? html`<div aria-hidden="true" style="position:fixed;inset:0;background:#fff;z-index:9999;pointer-events:none;"></div>` : ''}
          </section>

          <!-- Row 1: 6 Rotary MIDI Acoustic Stem Knobs -->
          <section class="panel">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <h2 class="panel-title">Acoustic Ensemble Stems</h2>
                <span class="panel-sub">6 MIDI-assignable rotary weights · Click prompt text to customize</span>
              </div>
              <div class="panel-controls">
                <harmonic-slider .value=${this.harmonicVibe} @change=${this.handleHarmonicChange}></harmonic-slider>
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${this.curatingStrings}
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('randomize-rhythmic'))}
                >
                  ${this.curatingStrings ? 'Refining Strings...' : 'Refresh Strings'}
                </button>
                <button
                  type="button"
                  class="btn-small"
                  ?disabled=${this.curatingMelodic}
                  @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('randomize-melodic'))}
                >
                  ${this.curatingMelodic ? 'Refining Harp & Piano...' : 'Refresh Harp & Piano'}
                </button>
              </div>
            </div>

            <div class="stems-grid">
              ${allPrompts.map((p) => this.renderPrompt(p))}
            </div>
          </section>

          <!-- Row 2: Creative Spatial XY Pad, Human Breath Pacer, & Pentatonic Lattice -->
          <section class="creative-row">
            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Acoustic Space</h2>
                  <span class="panel-sub">2D Intimacy &amp; Warmth Field</span>
                </div>
              </div>
              <acoustic-space-pad
                .x=${Number(((this.density - 0.18) / 0.45).toFixed(2))}
                .y=${Number(((this.brightness - 0.18) / 0.42).toFixed(2))}
                .showCC=${this.showMidiCC}
                .midiDispatcher=${this.midiDispatcher}
                @space-changed=${this.handleSpacePadChange}
              ></acoustic-space-pad>
            </div>

            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Breath Pacer</h2>
                  <span class="panel-sub">Human-operator cadence · equine entrainment untested</span>
                </div>
              </div>
              <breath-pacer .bpm=${this.bpm} @breath-sway=${this.handleBreathSway}></breath-pacer>
            </div>

            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">C Major Pentatonic Lattice</h2>
                  <span class="panel-sub">Click notes to audition through studio reverb</span>
                </div>
              </div>
              <pentatonic-lattice
                @play-pentatonic-note=${(e: CustomEvent) =>
                  (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('audition-note', { detail: e.detail }))}
                @voicing-selected=${(e: CustomEvent) =>
                  (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('pentatonic-voicing', { detail: e.detail }))}
              ></pentatonic-lattice>
            </div>
          </section>

          <!-- Row 3: Conditioning MIDI Knob Rack & Spectral Bus -->
          <section class="rack-row">
            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Acoustic Conditioning</h2>
                  <span class="panel-sub">Real-time Web Audio DSP + Synthesis MIDI Knobs · intended reduction, not a safety guarantee; no calibrated SPL ceiling yet</span>
                </div>
              </div>

              <div class="knobs-rack" @value-changed=${this.handleKnobParamChange} @cc-learned=${this.handleParamCcLearned}>
                <midi-param-knob
                  paramId="subRumble"
                  label="Rumble Cut"
                  .value=${this.subRumbleCutHz}
                  .defaultValue=${AUDIO_PARAMS.subRumbleCutHz.defaultValue}
                  .min=${AUDIO_PARAMS.subRumbleCutHz.uiMin}
                  .max=${AUDIO_PARAMS.subRumbleCutHz.uiMax}
                  .step=${1}
                  unit="Hz"
                  .decimals=${0}
                  color="#7fa68a"
                  .cc=${this.ccMappings.subRumble}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="transientSoftener"
                  label="Transient Soft"
                  .value=${this.transientSoftenerHz}
                  .defaultValue=${AUDIO_PARAMS.transientSoftenerHz.defaultValue}
                  .min=${AUDIO_PARAMS.transientSoftenerHz.uiMin}
                  .max=${AUDIO_PARAMS.transientSoftenerHz.uiMax}
                  .step=${50}
                  unit="Hz"
                  .decimals=${0}
                  color="#d4a359"
                  .cc=${this.ccMappings.transientSoftener}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="dynamicEvenness"
                  label="Even Dynamics"
                  .value=${this.dynamicEvenness}
                  .defaultValue=${AUDIO_PARAMS.dynamicEvenness.defaultValue}
                  .min=${AUDIO_PARAMS.dynamicEvenness.uiMin}
                  .max=${AUDIO_PARAMS.dynamicEvenness.uiMax}
                  .step=${0.01}
                  unit="%"
                  color="#7fa68a"
                  .cc=${this.ccMappings.dynamicEvenness}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="roomResonance"
                  label="Room"
                  .value=${this.roomResonance}
                  .defaultValue=${AUDIO_PARAMS.roomResonance.defaultValue}
                  .min=${AUDIO_PARAMS.roomResonance.uiMin}
                  .max=${AUDIO_PARAMS.roomResonance.uiMax}
                  .step=${0.01}
                  unit="%"
                  color="#d4a359"
                  .cc=${this.ccMappings.roomResonance}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="guidance"
                  label="Predictability"
                  .value=${this.guidance}
                  .defaultValue=${AUDIO_PARAMS.guidance.defaultValue}
                  .min=${AUDIO_PARAMS.guidance.uiMin}
                  .max=${AUDIO_PARAMS.guidance.uiMax}
                  .step=${0.1}
                  .decimals=${1}
                  color="#b89872"
                  .cc=${this.ccMappings.guidance}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="temperature"
                  label="Phrase Drift"
                  .value=${this.temperature}
                  .defaultValue=${AUDIO_PARAMS.temperature.defaultValue}
                  .min=${AUDIO_PARAMS.temperature.uiMin}
                  .max=${AUDIO_PARAMS.temperature.uiMax}
                  .step=${0.02}
                  .decimals=${2}
                  color="#9e8c76"
                  .cc=${this.ccMappings.temperature}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>
              </div>

              <div class="guard-bar">
                <div class="control-group">
                  <button
                    type="button"
                    class="btn-small ${this.muteDrums ? 'active' : ''}"
                    @click=${() => {
                      this.muteDrums = !this.muteDrums;
                      this.dispatchLyriaParam('muteDrums', this.muteDrums);
                    }}
                  >
                    ${this.muteDrums ? 'Percussion muted (default)' : 'Percussion allowed'}
                  </button>
                  <button
                    type="button"
                    class="btn-small ${this.negativeFilterEnabled ? 'active' : ''}"
                    @click=${() => {
                      this.negativeFilterEnabled = !this.negativeFilterEnabled;
                      this.dispatchLyriaParam('negativeFilterEnabled', this.negativeFilterEnabled);
                    }}
                  >
                    ${this.negativeFilterEnabled ? 'No Vocals & Swells Guard: On' : 'Guard: Off'}
                  </button>
                </div>

                <span class="panel-sub">${this.keyScaleActive ? this.activeScaleLabel : 'OPEN_PENTATONIC'} · 48 kHz</span>
              </div>

              <div class="guard-bar" aria-label="Master volume and calibration">
                <div class="control-group">
                  <label class="panel-sub" for="master-volume">Master volume ${Math.round(this.masterVolume * 100)}%</label>
                  <input
                    id="master-volume"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    .value=${String(Math.round(this.masterVolume * 100))}
                    aria-label="Master volume (digital gain, not SPL)"
                    title="Digital master gain after the compressor. Not an SPL-at-ear calibration."
                    @input=${(e: Event) => {
                      const v = Number((e.target as HTMLInputElement).value) / 100;
                      this.masterVolume = v;
                      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('master-volume-changed', { detail: v }));
                    }}
                  />
                  <button
                    type="button"
                    class="btn-small"
                    title="Play 1 kHz reference tone through the full chain for SPL-meter calibration at 1 m"
                    @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('calibration-tone'))}
                  >
                    Cal. tone
                  </button>
                  <button
                    type="button"
                    class="btn-small"
                    title="Record measured SPL at 1 m for the calibration tone (reference only; no automatic gain change)"
                    @click=${() => (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('calibration-record'))}
                  >
                    Calibrate…
                  </button>
                </div>
                <span class="panel-sub">${this.calibrationLabel}</span>
              </div>
            </div>

            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Spectral Bus EQ</h2>
                  <span class="panel-sub">Two EQ bands + Air Ceiling (shares the Transient Soft LPF — last writer wins)</span>
                </div>
              </div>

              <live-equalizer .audioLevel=${this.audioLevel}></live-equalizer>

              <div class="panel-sub">
                Double-click any fader to return to balanced barn neutral · 48 kHz stereo output
              </div>
            </div>
          </section>
        </main>
      </div>
    `;
  }

  private renderPrompt(p: Prompt) {
    return html`
      <prompt-controller
        promptId=${p.promptId}
        .text=${p.text}
        .weight=${p.weight}
        .cc=${p.cc}
        .showCC=${this.showMidiCC}
        .midiDispatcher=${this.midiDispatcher}
        color=${p.color}
        .active=${p.active !== false}
        .audioLevel=${this.audioLevel}
        .highlighted=${this.hoveredPromptId === p.promptId}
        @mouseenter=${() => (this.hoveredPromptId = p.promptId)}
        @mouseleave=${() => (this.hoveredPromptId = null)}
        @prompt-changed=${(e: CustomEvent<Prompt>) => this.handlePromptChanged(e)}
        @cc-learned=${(e: CustomEvent<{ promptId: string; cc: number }>) => this.handlePromptCcLearned(e)}
      >
      </prompt-controller>
    `;
  }

  private handlePromptChanged(e: CustomEvent<Prompt>) {
    const { promptId, text, weight, active, cc } = e.detail;
    const prompt = this.prompts.get(promptId);
    if (!prompt) return;
    const oldWeight = prompt.weight;
    prompt.text = text;
    prompt.weight = weight;
    prompt.active = active;
    prompt.cc = cc;
    this.prompts = new Map(this.prompts);
    this.requestUpdate();
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('prompts-changed', {
        detail: { prompts: this.prompts, changedId: promptId, delta: weight - oldWeight },
      }),
    );
  }
}
