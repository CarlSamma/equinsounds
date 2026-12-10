/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import type { MidiDispatcher } from '../utils/MidiDispatcher';
import type { ControlChange } from '../types';

@customElement('midi-param-knob')
export class MidiParamKnob extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      user-select: none;
      font-family: var(--font-ui, 'Plus Jakarta Sans', sans-serif);
    }

    .knob-wrap {
      width: 56px;
      height: 56px;
      position: relative;
      cursor: ns-resize;
      touch-action: none;
      outline: none;
      border-radius: 50%;
    }

    .knob-wrap:focus-visible svg {
      filter: drop-shadow(0 0 8px rgba(212, 163, 89, 0.55));
    }

    svg {
      width: 100%;
      height: 100%;
      display: block;
      transition: filter 0.18s ease;
    }

    .track {
      fill: none;
      stroke: rgba(237, 231, 220, 0.12);
      stroke-width: 3;
      stroke-linecap: round;
    }

    .value-arc {
      fill: none;
      stroke-width: 3.5;
      stroke-linecap: round;
    }

    .dial-body {
      fill: #1b1d19;
      stroke: rgba(237, 231, 220, 0.14);
      stroke-width: 1;
    }

    .needle {
      stroke: #ede7dc;
      stroke-width: 2;
      stroke-linecap: round;
    }

    .meta {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1px;
      text-align: center;
      width: 100%;
    }

    .label {
      font-size: 0.68rem;
      font-weight: 600;
      color: var(--color-text, #ede7dc);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 104px;
    }

    .readout {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.64rem;
      color: var(--color-text-muted, #a69e90);
    }

    .cc-btn {
      margin-top: 2px;
      background: rgba(237, 231, 220, 0.05);
      border: 1px solid rgba(237, 231, 220, 0.14);
      color: #a69e90;
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-size: 0.58rem;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }

    .cc-btn:hover {
      color: #ede7dc;
      border-color: rgba(212, 163, 89, 0.5);
    }

    .cc-btn.learning {
      color: #111210;
      background: #d4a359;
      border-color: #d4a359;
    }
  `;

  @property({ type: String }) paramId = '';
  @property({ type: String }) label = '';
  @property({ type: Number }) value = 0;
  @property({ type: Number }) defaultValue = 0;
  @property({ type: Number }) min = 0;
  @property({ type: Number }) max = 1;
  @property({ type: Number }) step = 0.01;
  @property({ type: String }) unit = '';
  @property({ type: Number }) decimals = 2;
  @property({ type: String }) color = '#d4a359';
  @property({ type: Number }) cc = 20;
  @property({ type: Boolean }) showCC = false;
  @property({ type: Boolean }) learnMode = false;
  @property({ type: Object }) midiDispatcher: MidiDispatcher | null = null;

  private dragStartY = 0;
  private dragStartNorm = 0;
  private boundMidiHandler = (e: Event) => this.handleMidiCC(e as CustomEvent<ControlChange>);

  connectedCallback() {
    super.connectedCallback();
    this.midiDispatcher?.addEventListener('cc-message', this.boundMidiHandler);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.midiDispatcher?.removeEventListener('cc-message', this.boundMidiHandler);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('midiDispatcher')) {
      const prev = changed.get('midiDispatcher') as MidiDispatcher | null;
      prev?.removeEventListener('cc-message', this.boundMidiHandler);
      this.midiDispatcher?.addEventListener('cc-message', this.boundMidiHandler);
    }
  }

  private handleMidiCC(e: CustomEvent<ControlChange>) {
    const { cc, value } = e.detail;
    if (this.learnMode) {
      this.cc = cc;
      this.learnMode = false;
      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('cc-learned', { detail: { paramId: this.paramId, cc }, bubbles: true, composed: true }),
      );
    } else if (cc === this.cc) {
      const norm = value / 127;
      this.setFromNormalized(norm, 'midi');
    }
  }

  private get normalized(): number {
    if (this.max === this.min) return 0;
    return Math.max(0, Math.min(1, (this.value - this.min) / (this.max - this.min)));
  }

  private setFromNormalized(norm: number, source: 'midi' | 'pointer' | 'wheel' | 'keyboard' | 'control' = 'control') {
    const clampedNorm = Math.max(0, Math.min(1, norm));
    const raw = this.min + clampedNorm * (this.max - this.min);
    const snapped = Math.round(raw / this.step) * this.step;
    const next = Math.max(this.min, Math.min(this.max, Number(snapped.toFixed(4))));
    if (next !== this.value) {
      this.value = next;
      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('value-changed', {
          detail: { paramId: this.paramId, value: this.value, source },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus();
    this.dragStartY = e.clientY;
    this.dragStartNorm = this.normalized;
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    const delta = (this.dragStartY - e.clientY) / 140;
    this.setFromNormalized(this.dragStartNorm + delta, 'pointer');
  };

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  };

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const delta = (e.shiftKey ? 0.05 : 0.02) * dir;
    this.setFromNormalized(this.normalized + delta, 'wheel');
  }

  private handleKeyDown(e: KeyboardEvent) {
    const delta = e.shiftKey ? 0.08 : 0.02;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.setFromNormalized(this.normalized + delta, 'keyboard');
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      this.setFromNormalized(this.normalized - delta, 'keyboard');
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      this.value = this.defaultValue;
      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('value-changed', {
          detail: { paramId: this.paramId, value: this.value },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  private handleDoubleClick() {
    this.value = this.defaultValue;
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('value-changed', {
        detail: { paramId: this.paramId, value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  private describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
    const start = this.polarToCartesian(cx, cy, r, endAngle);
    const end = this.polarToCartesian(cx, cy, r, startAngle);
    const largeArc = Math.abs(endAngle - startAngle) <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', r, r, 0, largeArc, 0, end.x, end.y].join(' ');
  }

  private formatDisplay(): string {
    if (this.unit === '%') {
      return `${Math.round(this.normalized * 100)}%`;
    }
    if (this.unit === 'Hz') {
      if (this.value >= 1000) return `${(this.value / 1000).toFixed(1)} kHz`;
      return `${Math.round(this.value)} Hz`;
    }
    return `${this.value.toFixed(this.decimals)}${this.unit ? ` ${this.unit}` : ''}`;
  }

  render() {
    const norm = this.normalized;
    const minAngle = -135;
    const maxAngle = 135;
    const currentAngle = minAngle + norm * (maxAngle - minAngle);
    const cx = 50;
    const cy = 50;
    const r = 38;
    const needleStart = this.polarToCartesian(cx, cy, 12, currentAngle);
    const needleEnd = this.polarToCartesian(cx, cy, 30, currentAngle);

    return html`
      <div
        class="knob-wrap"
        tabindex="0"
        role="slider"
        aria-label=${this.label}
        aria-valuemin=${this.min}
        aria-valuemax=${this.max}
        aria-valuenow=${this.value}
        title="Drag vertically, scroll, or double-click to reset"
        @pointerdown=${this.handlePointerDown}
        @wheel=${this.handleWheel}
        @keydown=${this.handleKeyDown}
        @dblclick=${this.handleDoubleClick}
      >
        <svg viewBox="0 0 100 100">
          <path class="track" d=${this.describeArc(cx, cy, r, minAngle, maxAngle)} />
          ${norm > 0.005
            ? html`<path class="value-arc" stroke=${this.color} d=${this.describeArc(cx, cy, r, minAngle, currentAngle)} />`
            : ''}
          <circle class="dial-body" cx=${cx} cy=${cy} r="28" />
          <line class="needle" x1=${needleStart.x} y1=${needleStart.y} x2=${needleEnd.x} y2=${needleEnd.y} />
        </svg>
      </div>
      <div class="meta">
        <span class="label" title=${this.label}>${this.label}</span>
        <span class="readout">${this.formatDisplay()}</span>
        ${this.showCC
          ? html`
              <button
                type="button"
                class=${classMap({ 'cc-btn': true, learning: this.learnMode })}
                @click=${() => (this.learnMode = !this.learnMode)}
                title="Click then move a hardware MIDI knob to bind"
              >
                ${this.learnMode ? 'Move Knob' : `CC ${this.cc}`}
              </button>
            `
          : ''}
      </div>
    `;
  }
}
