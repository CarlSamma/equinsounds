/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement, svg } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';

import './WeightKnob';
import type { WeightKnob } from './WeightKnob';
import type { MidiDispatcher } from '../utils/MidiDispatcher';
import type { Prompt, ControlChange } from '../types';

/** A single acoustic prompt stem associated with a rotary MIDI CC knob. */
@customElement('prompt-controller')
export class PromptController extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      font-family: var(--font-ui, 'Plus Jakarta Sans', sans-serif);
      outline: none;
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      position: relative;
    }

    :host([highlighted]) {
      transform: translateY(-2px);
      z-index: 10;
    }

    .container {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 12px 10px;
      border-radius: 10px;
      background: rgba(24, 25, 22, 0.85);
      border: 1px solid rgba(237, 231, 220, 0.1);
      transition: border-color 0.2s ease, background 0.2s ease, opacity 0.2s ease;
      position: relative;
    }

    .container.inactive {
      opacity: 0.48;
    }

    :host([highlighted]) .container {
      background: rgba(34, 36, 30, 0.95);
      border-color: rgba(212, 163, 89, 0.45);
    }

    .top-strip {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }

    .mute-pill-btn {
      background: rgba(237, 231, 220, 0.05);
      border: 1px solid rgba(237, 231, 220, 0.12);
      color: #a69e90;
      font-size: 0.62rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 5px;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }

    .mute-pill-btn.active {
      color: #ede7dc;
      border-color: rgba(127, 166, 138, 0.5);
      background: rgba(127, 166, 138, 0.16);
    }

    .weight-readout {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.68rem;
      font-weight: 600;
      color: #ede7dc;
    }

    weight-knob {
      width: 72px;
      max-width: 72px;
    }

    .text-area-wrapper {
      width: 100%;
      position: relative;
      display: flex;
      align-items: center;
      gap: 4px;
      border-top: 1px solid rgba(237, 231, 220, 0.08);
      padding-top: 8px;
      min-height: 2.3rem;
    }

    #text {
      flex: 1;
      background: transparent;
      border: none;
      color: #ede7dc;
      font-family: inherit;
      font-size: 0.72rem;
      font-weight: 500;
      text-align: left;
      padding: 0;
      outline: none;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      white-space: normal;
      word-break: break-word;
      line-height: 1.3;
      cursor: text;
    }

    .magic-btn {
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.1);
      cursor: pointer;
      color: #d4a359;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
      border-radius: 6px;
      transition: all 0.16s ease;
      width: 26px;
      height: 26px;
      flex-shrink: 0;
    }

    .magic-btn:hover {
      background: rgba(212, 163, 89, 0.16);
      border-color: rgba(212, 163, 89, 0.4);
    }

    .magic-btn.generating {
      animation: spin 1s linear infinite;
      pointer-events: none;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    #cc-label {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-size: 0.6rem;
      font-weight: 600;
      color: #a69e90;
      background: rgba(237, 231, 220, 0.05);
      border: 1px solid rgba(237, 231, 220, 0.14);
      cursor: pointer;
      user-select: none;
      padding: 2px 8px;
      border-radius: 4px;
      transition: all 0.16s ease;
    }

    #cc-label:hover {
      color: #ede7dc;
      border-color: rgba(212, 163, 89, 0.5);
    }

    #cc-label.learn {
      color: #111210;
      background: #d4a359;
      border-color: #d4a359;
    }

    :host([filtered]) {
      opacity: 0.25;
      pointer-events: none;
    }

    svg {
      width: 13px;
      height: 13px;
      fill: currentColor;
    }
  `;

  @property({ type: String, reflect: true }) promptId = '';
  @property({ type: String }) text = '';
  @property({ type: Number }) weight = 0;
  @property({ type: String }) color = '#d4a359';
  @property({ type: Boolean, reflect: true }) filtered = false;
  @property({ type: Boolean }) generating = false;
  @property({ type: Boolean, reflect: true }) highlighted = false;
  @property({ type: Boolean }) active = true;

  @property({ type: Number }) cc = 10;
  @property({ type: Boolean }) learnMode = false;
  @property({ type: Boolean }) showCC = false;

  @query('weight-knob') private weightKnob!: WeightKnob;
  @query('#text') private textInput!: HTMLDivElement;

  @property({ type: Object }) midiDispatcher: MidiDispatcher | null = null;
  @property({ type: Number }) audioLevel = 0;

  private boundMidiHandler = (e: Event) => {
    const customEvent = e as CustomEvent<ControlChange>;
    const { cc, value } = customEvent.detail;
    if (this.learnMode) {
      this.cc = cc;
      this.learnMode = false;
      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('cc-learned', { detail: { promptId: this.promptId, cc }, bubbles: true, composed: true }),
      );
      this.dispatchPromptChange();
    } else if (cc === this.cc) {
      this.weight = Number(((value / 127) * 4 - 2).toFixed(2));
      this.dispatchPromptChange();
    }
  };

  connectedCallback() {
    super.connectedCallback();
    this.midiDispatcher?.addEventListener('cc-message', this.boundMidiHandler);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.midiDispatcher?.removeEventListener('cc-message', this.boundMidiHandler);
  }

  firstUpdated() {
    if (this.textInput) {
      this.textInput.textContent = this.text;
    }
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('midiDispatcher')) {
      const prev = changed.get('midiDispatcher') as MidiDispatcher | null;
      prev?.removeEventListener('cc-message', this.boundMidiHandler);
      this.midiDispatcher?.addEventListener('cc-message', this.boundMidiHandler);
    }
    if (changed.has('text') && this.textInput && this.shadowRoot?.activeElement !== this.textInput) {
      this.textInput.textContent = this.text;
    }
  }

  private dispatchPromptChange() {
    const index = parseInt(this.promptId.split('-')[1], 10);
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent<Prompt>('prompt-changed', {
        detail: {
          promptId: this.promptId,
          text: this.text,
          weight: this.weight,
          cc: this.cc,
          color: this.color,
          category: index < 3 ? 'drums' : 'else',
          active: this.active,
        },
      }),
    );
  }

  private updateWeight(e: Event) {
    this.weight = (e.target as WeightKnob).value;
    this.dispatchPromptChange();
  }

  private toggleActive(e: Event) {
    e.stopPropagation();
    this.active = !this.active;
    this.dispatchPromptChange();
  }

  private handleTextBlur() {
    const val = this.textInput.innerText.trim();
    if (val) this.text = val;
    else this.textInput.innerText = this.text;
    this.dispatchPromptChange();
  }

  private handleGenerate(e: Event) {
    e.stopPropagation();
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('generate-prompt', {
        detail: { promptId: this.promptId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    const effectiveAudioLevel = this.filtered || !this.active || Math.abs(this.weight) <= 0.05 ? 0 : this.audioLevel;

    return html`
      <div class="container ${classMap({ inactive: !this.active })}" role="group" aria-label="Control for ${this.text}">
        <div class="top-strip">
          <button
            type="button"
            class="mute-pill-btn ${this.active ? 'active' : ''}"
            @click=${this.toggleActive}
            title=${this.active ? 'Mute acoustic stem' : 'Enable acoustic stem'}
          >
            ${this.active ? 'Active' : 'Muted'}
          </button>
          <span class="weight-readout">${this.weight >= 0 ? '+' : ''}${this.weight.toFixed(2)}</span>
        </div>

        <weight-knob
          aria-label="Intensity for ${this.text}"
          .value=${this.weight}
          .color=${this.color}
          .audioLevel=${effectiveAudioLevel}
          @input=${this.updateWeight}
        ></weight-knob>

        <div class="text-area-wrapper">
          <div
            id="text"
            role="textbox"
            aria-label="Acoustic instrument prompt"
            contenteditable="true"
            spellcheck="false"
            @blur=${this.handleTextBlur}
          ></div>

          <button
            type="button"
            class="magic-btn ${this.generating ? 'generating' : ''}"
            title="Refine prompt with AI"
            aria-label="Generate acoustic prompt suggestion"
            @click=${this.handleGenerate}
          >
            ${this.generating
              ? svg`<path d="M12,4V2A10,10 0 0,0 2,12H4A8,8 0 0,1 12,4Z" />`
              : svg`<path d="M7.5,5.6L5,7L6.4,4.5L5,2L7.5,3.4L10,2L8.6,4.5L10,7L7.5,5.6M19.5,15.4L22,14L20.6,16.5L22,19L19.5,17.6L17,19L18.4,16.5L17,14L19.5,15.4M22,2L20.6,4.5L22,7L19.5,5.6L17,7L18.4,4.5L17,2L19.5,3.4L22,2M13.34,12.78L15.78,10.34L13.66,8.22L11.22,10.66L13.34,12.78M14.37,7.29L16.71,9.63C17.1,10.02 17.1,10.65 16.71,11.04L5.04,22.71C4.65,23.1 4.02,23.1 3.63,22.71L1.29,20.37C0.9,19.98 0.9,19.35 1.29,18.96L12.96,7.29C13.35,6.9 13.98,6.9 14.37,7.29Z" />`}
          </button>
        </div>

        ${this.showCC
          ? html`
              <button
                type="button"
                id="cc-label"
                aria-label=${this.learnMode ? 'Cancel MIDI learn' : `MIDI CC ${this.cc}`}
                class=${classMap({ learn: this.learnMode })}
                @click=${() => (this.learnMode = !this.learnMode)}
                title="Click then move a physical MIDI knob to bind"
              >
                ${this.learnMode ? 'Move Knob' : `CC ${this.cc}`}
              </button>
            `
          : ''}
      </div>
    `;
  }
}
