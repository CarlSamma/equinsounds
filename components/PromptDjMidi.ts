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
import type { PlaybackState, Prompt, LatentSeed } from '../types';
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
  @state() private activeScene: string | null = 'Stall Settling';
  @state() private showLogs = false;
  @state() private hoveredPromptId: string | null = null;
  @state() private timerActive = false;
  @state() private keyScaleActive = true;
  @state() private harmonicVibe = 0.45;
  @state() private arrangementStyle = 'Equine Barn Sanctuary';

  // Lyria RealTime & Acoustic Conditioning Parameters
  @state() private density = 0.36;
  @state() private brightness = 0.34;
  @state() private guidance = 5.2;
  @state() private temperature = 0.35;
  @state() private subRumbleCutHz = 70;
  @state() private transientSoftenerHz = 5000;
  @state() private dynamicEvenness = 0.85;
  @state() private roomResonance = 0.45;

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

  private handleKnobParamChange(e: CustomEvent<{ paramId: string; value: number }>) {
    const { paramId, value } = e.detail;
    switch (paramId) {
      case 'subRumble':
        this.subRumbleCutHz = value;
        this.dispatchEquineDsp('subRumbleCutHz', value);
        break;
      case 'transientSoftener':
        this.transientSoftenerHz = value;
        this.dispatchEquineDsp('transientSoftenerHz', value);
        break;
      case 'dynamicEvenness':
        this.dynamicEvenness = value;
        this.dispatchEquineDsp('dynamicEvenness', value);
        break;
      case 'roomResonance':
        this.roomResonance = value;
        this.dispatchEquineDsp('roomResonance', value);
        break;
      case 'guidance':
        this.guidance = value;
        this.dispatchLyriaParam('guidance', value);
        break;
      case 'temperature':
        this.temperature = value;
        this.dispatchLyriaParam('temperature', value);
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
    this.dispatchEquineDsp('roomResonance', this.roomResonance);
    this.dispatchEquineDsp('transientSoftenerHz', this.transientSoftenerHz);
  }

  private handleBreathSway(e: CustomEvent<number>) {
    const norm = e.detail; // 0..1 gentle breathing wave
    const modulatedCutoff = Math.round(this.transientSoftenerHz * (0.9 + norm * 0.14));
    this.dispatchEquineDsp('transientSoftenerHz', modulatedCutoff);
  }

  private setScene(scene: string) {
    this.activeScene = this.activeScene === scene ? null : scene;

    let pressure = 0.35;
    if (this.activeScene) {
      switch (this.activeScene) {
        case 'Stall Settling':
          pressure = 0.25;
          this.density = 0.28;
          this.brightness = 0.3;
          this.roomResonance = 0.45;
          this.transientSoftenerHz = 4600;
          break;
        case 'Grooming & Bonding':
          pressure = 0.45;
          this.density = 0.42;
          this.brightness = 0.38;
          this.roomResonance = 0.4;
          this.transientSoftenerHz = 5400;
          break;
        case 'Deep Rest':
          pressure = 0.2;
          this.density = 0.24;
          this.brightness = 0.24;
          this.roomResonance = 0.55;
          this.transientSoftenerHz = 3600;
          break;
        case 'Twilight Barn':
          pressure = 0.4;
          this.density = 0.35;
          this.brightness = 0.32;
          this.roomResonance = 0.65;
          this.transientSoftenerHz = 4400;
          break;
        case 'Equine Bodywork':
          pressure = 0.3;
          this.density = 0.32;
          this.brightness = 0.28;
          this.dynamicEvenness = 0.95;
          this.transientSoftenerHz = 4000;
          break;
      }
      this.dispatchLyriaParam('density', this.density);
      this.dispatchLyriaParam('brightness', this.brightness);
      this.dispatchEquineDsp('roomResonance', this.roomResonance);
      this.dispatchEquineDsp('transientSoftenerHz', this.transientSoftenerHz);
      this.dispatchEquineDsp('dynamicEvenness', this.dynamicEvenness);
    }

    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('velvet-changed', { detail: pressure }));
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('protocol-changed', { detail: this.activeScene }));
  }

  private dispatchSelect(name: string, value: string) {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent(`${name}-changed`, { detail: value }));
  }

  private dispatchLyriaParam(param: string, value: unknown) {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('lyria-config-changed', { detail: { param, value } }));
  }

  private dispatchEquineDsp(param: string, value: number) {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('equine-dsp-changed', { detail: { param, value } }));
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
  }

  private stopTimer() {
    this.pauseTimer();
    this.sessionMinutes = 0;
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
        <span class="brand-wordmark">Equine Calm</span>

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

          <div class="bpm-control" title="Unhurried Equine Tempo (Shift+Click +/-4)">
            <button type="button" class="bpm-btn" @click=${(e: MouseEvent) => this.updateBpm(-1, e)}>-</button>
            <span class="bpm-val">${this.bpm} BPM</span>
            <button type="button" class="bpm-btn" @click=${(e: MouseEvent) => this.updateBpm(1, e)}>+</button>
          </div>

          <div class="scene-tabs" role="group" aria-label="Barn Wellness Scenes">
            ${['Stall Settling', 'Grooming & Bonding', 'Deep Rest', 'Twilight Barn', 'Equine Bodywork'].map(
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

          <div class="session-timer" title="Barn Relaxation Session Timer">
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
              <h1 class="brief-title">Equine Barn Acoustic Sanctuary</h1>
              <div class="brief-meta">
                Instrumental only · C Major Pentatonic · ${this.bpm} BPM · Zero percussion, transients, or sub-bass rumble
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
                <option value="Deep Parasympathetic Calm">Deep Parasympathetic Calm</option>
              </select>

              <select
                class="studio-select"
                aria-label="Arrangement Preset"
                @change=${(e: Event) => (this.arrangementStyle = (e.target as HTMLSelectElement).value)}
              >
                <option value="Equine Barn Sanctuary">Equine Barn Sanctuary</option>
                <option value="Stall Settling">Stall Settling</option>
                <option value="Grooming & Bonding">Grooming &amp; Bonding</option>
                <option value="Deep Parasympathetic Rest">Deep Parasympathetic Rest</option>
                <option value="Twilight Pasture">Twilight Pasture</option>
                <option value="Equine Bodywork">Equine Bodywork</option>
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

          <!-- Row 2: Creative Spatial XY Pad, Parasympathetic Breath Pacer, & C Major Pentatonic Lattice -->
          <section class="creative-row">
            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Barn Acoustic Space</h2>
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
                  <h2 class="panel-title">Equine Breath Pacer</h2>
                  <span class="panel-sub">Co-regulation cadence</span>
                </div>
              </div>
              <breath-pacer .bpm=${this.bpm} @breath-sway=${this.handleBreathSway}></breath-pacer>
            </div>

            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">C Major Pentatonic Lattice</h2>
                  <span class="panel-sub">Click notes to audition through barn reverb</span>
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

          <!-- Row 3: Equine-Safe Conditioning MIDI Knob Rack & Spectral Bus -->
          <section class="rack-row">
            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Equine Safety &amp; Acoustic Conditioning</h2>
                  <span class="panel-sub">Real-time Web Audio DSP + Synthesis MIDI Knobs</span>
                </div>
              </div>

              <div class="knobs-rack" @value-changed=${this.handleKnobParamChange} @cc-learned=${this.handleParamCcLearned}>
                <midi-param-knob
                  paramId="subRumble"
                  label="Rumble Cut"
                  .value=${this.subRumbleCutHz}
                  .defaultValue=${70}
                  .min=${35}
                  .max=${150}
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
                  .defaultValue=${5000}
                  .min=${2000}
                  .max=${9000}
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
                  .defaultValue=${0.85}
                  .min=${0}
                  .max=${1}
                  .step=${0.01}
                  unit="%"
                  color="#7fa68a"
                  .cc=${this.ccMappings.dynamicEvenness}
                  .showCC=${this.showMidiCC}
                  .midiDispatcher=${this.midiDispatcher}
                ></midi-param-knob>

                <midi-param-knob
                  paramId="roomResonance"
                  label="Barn Room"
                  .value=${this.roomResonance}
                  .defaultValue=${0.45}
                  .min=${0}
                  .max=${1}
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
                  .defaultValue=${5.2}
                  .min=${1}
                  .max=${6}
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
                  .defaultValue=${0.35}
                  .min=${0.1}
                  .max=${1.0}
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
                    ${this.muteDrums ? 'No Percussion: Locked' : 'Percussion: Allowed'}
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
            </div>

            <div class="panel">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <h2 class="panel-title">Spectral Bus EQ</h2>
                  <span class="panel-sub">Three-band acoustic warmth contour</span>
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
