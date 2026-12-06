/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { MidiDispatcher } from '../utils/MidiDispatcher';
import type { ControlChange } from '../types';

@customElement('acoustic-space-pad')
export class AcousticSpacePad extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
    }

    .pad-surface {
      position: relative;
      width: 100%;
      height: 176px;
      border-radius: 10px;
      background:
        radial-gradient(circle at var(--px, 36%) var(--py, 66%), rgba(212, 163, 89, 0.16) 0%, transparent 55%),
        linear-gradient(180deg, rgba(31, 33, 28, 0.9) 0%, rgba(20, 21, 18, 0.96) 100%);
      border: 1px solid rgba(237, 231, 220, 0.12);
      cursor: crosshair;
      touch-action: none;
      overflow: hidden;
      outline: none;
    }

    .pad-surface:focus-visible {
      border-color: #d4a359;
    }

    .grid-lines {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, rgba(237, 231, 220, 0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(237, 231, 220, 0.05) 1px, transparent 1px);
      background-size: 25% 25%;
    }

    .axis-label {
      position: absolute;
      font-size: 0.62rem;
      font-weight: 500;
      color: rgba(237, 231, 220, 0.48);
      pointer-events: none;
      letter-spacing: 0.02em;
    }
    .axis-top { top: 8px; left: 50%; transform: translateX(-50%); }
    .axis-bottom { bottom: 8px; left: 50%; transform: translateX(-50%); }
    .axis-left { left: 10px; top: 50%; transform: translateY(-50%); }
    .axis-right { right: 10px; top: 50%; transform: translateY(-50%); }

    .crosshair-x,
    .crosshair-y {
      position: absolute;
      pointer-events: none;
      background: rgba(212, 163, 89, 0.22);
    }
    .crosshair-x {
      left: 0;
      right: 0;
      height: 1px;
    }
    .crosshair-y {
      top: 0;
      bottom: 0;
      width: 1px;
    }

    .puck {
      position: absolute;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #d4a359;
      border: 2px solid #ede7dc;
      transform: translate(-50%, -50%);
      pointer-events: none;
      box-shadow: 0 0 0 6px rgba(212, 163, 89, 0.16);
      transition: transform 0.08s ease;
    }

    .puck.dragging {
      transform: translate(-50%, -50%) scale(1.12);
    }

    .coords-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.68rem;
      color: #a69e90;
      gap: 8px;
    }

    .cc-pair {
      display: flex;
      gap: 6px;
    }

    .cc-chip {
      background: rgba(237, 231, 220, 0.05);
      border: 1px solid rgba(237, 231, 220, 0.14);
      color: #a69e90;
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-size: 0.58rem;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
    }
    .cc-chip.learning {
      background: #d4a359;
      color: #111210;
      border-color: #d4a359;
    }
  `;

  @property({ type: Number }) x = 0.36; // 0..1 Intimacy -> Timber Hall (Density + Room)
  @property({ type: Number }) y = 0.34; // 0..1 Velvet Warmth -> Soft Clarity (Brightness + LPF)
  @property({ type: Boolean }) showCC = false;
  @property({ type: Number }) ccX = 26;
  @property({ type: Number }) ccY = 27;
  @property({ type: Object }) midiDispatcher: MidiDispatcher | null = null;

  @state() private isDragging = false;
  @state() private learnAxis: 'x' | 'y' | null = null;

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
    if (this.learnAxis === 'x') {
      this.ccX = cc;
      this.learnAxis = null;
      return;
    }
    if (this.learnAxis === 'y') {
      this.ccY = cc;
      this.learnAxis = null;
      return;
    }
    if (cc === this.ccX) {
      this.x = Number((value / 127).toFixed(2));
      this.emitChange();
    } else if (cc === this.ccY) {
      this.y = Number((value / 127).toFixed(2));
      this.emitChange();
    }
  }

  private updateFromPointer(e: PointerEvent) {
    const surface = this.shadowRoot?.querySelector('.pad-surface') as HTMLElement | null;
    if (!surface) return;
    const rect = surface.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    this.x = Number(nx.toFixed(2));
    this.y = Number(ny.toFixed(2));
    this.emitChange();
  }

  private emitChange() {
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('space-changed', {
        detail: { x: this.x, y: this.y },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.isDragging = true;
    this.updateFromPointer(e);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.updateFromPointer(e);
  };

  private handlePointerUp = () => {
    this.isDragging = false;
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  };

  render() {
    const px = `${this.x * 100}%`;
    const py = `${(1 - this.y) * 100}%`;

    return html`
      <div
        class="pad-surface"
        style="--px: ${px}; --py: ${py};"
        tabindex="0"
        role="application"
        aria-label="Acoustic Barn Space XY Pad"
        @pointerdown=${this.handlePointerDown}
      >
        <div class="grid-lines"></div>
        <span class="axis-label axis-top">Soft Clarity</span>
        <span class="axis-label axis-bottom">Velvet Warmth</span>
        <span class="axis-label axis-left">Intimate Stall</span>
        <span class="axis-label axis-right">Timber Hall</span>

        <div class="crosshair-x" style="top: ${py}"></div>
        <div class="crosshair-y" style="left: ${px}"></div>
        <div class="puck ${this.isDragging ? 'dragging' : ''}" style="left: ${px}; top: ${py}"></div>
      </div>

      <div class="coords-row">
        <span>Room/Density ${Math.round(this.x * 100)}% · Warmth/Clarity ${Math.round(this.y * 100)}%</span>
        ${this.showCC
          ? html`
              <div class="cc-pair">
                <button
                  type="button"
                  class="cc-chip ${this.learnAxis === 'x' ? 'learning' : ''}"
                  @click=${() => (this.learnAxis = this.learnAxis === 'x' ? null : 'x')}
                >
                  ${this.learnAxis === 'x' ? 'Move X' : `X:CC${this.ccX}`}
                </button>
                <button
                  type="button"
                  class="cc-chip ${this.learnAxis === 'y' ? 'learning' : ''}"
                  @click=${() => (this.learnAxis = this.learnAxis === 'y' ? null : 'y')}
                >
                  ${this.learnAxis === 'y' ? 'Move Y' : `Y:CC${this.ccY}`}
                </button>
              </div>
            `
          : ''}
      </div>
    `;
  }
}
