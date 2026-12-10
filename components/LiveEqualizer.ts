/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { EQ_UI_DEFAULTS } from '../utils/Safety';

@customElement('live-equalizer')
export class LiveEqualizer extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 152px;
      background: rgba(20, 21, 18, 0.85);
      border: 1px solid rgba(237, 231, 220, 0.1);
      border-radius: 10px;
      position: relative;
      overflow: hidden;
      padding: 12px 14px;
      box-sizing: border-box;
    }
    .eq-container {
      display: flex;
      justify-content: space-around;
      align-items: stretch;
      width: 100%;
      height: 100%;
      gap: 20px;
    }
    .eq-strip {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .slider-track {
      width: 16px;
      flex: 1;
      background: rgba(237, 231, 220, 0.06);
      border-radius: 4px;
      position: relative;
      cursor: ns-resize;
      touch-action: none;
    }
    .viz-bar {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      background: rgba(127, 166, 138, 0.2);
      border-radius: 4px;
      transition: height 0.08s ease-out;
      pointer-events: none;
    }
    .slider-fill {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      background: linear-gradient(to top, rgba(212, 163, 89, 0.35), #d4a359);
      border-radius: 4px;
      pointer-events: none;
      opacity: 0.78;
    }
    .slider-handle {
      position: absolute;
      left: 50%;
      width: 24px;
      height: 4px;
      background: #ede7dc;
      border-radius: 2px;
      transform: translate(-50%, 50%);
      pointer-events: none;
      z-index: 2;
    }
    .strip-label {
      font-size: 0.68rem;
      font-weight: 600;
      color: #a69e90;
      white-space: nowrap;
    }
  `;

  @property({ type: Number }) audioLevel = 0;
  // Defaults reproduce helper boot state (EQ 0 dB; Air Ceiling -> 5000 Hz LPF).
  // index.tsx dispatches these to the helper on startup (boot-state sync, Tier 1).
  @state() private low = EQ_UI_DEFAULTS.low;
  @state() private mid = EQ_UI_DEFAULTS.mid;
  @state() private high = EQ_UI_DEFAULTS.high;

  private handlePointerDown(e: PointerEvent, band: 'low' | 'mid' | 'high') {
    e.preventDefault();
    const track = e.currentTarget as HTMLElement;
    const update = (pe: PointerEvent) => {
      const rect = track.getBoundingClientRect();
      const val = Math.max(0, Math.min(1, 1 - (pe.clientY - rect.top) / rect.height));

      if (band === 'low') this.low = val;
      if (band === 'mid') this.mid = val;
      if (band === 'high') this.high = val;

      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('eq-change', {
          detail: { band, value: val },
          bubbles: true,
          composed: true,
        }),
      );
    };

    update(e);
    const stop = () => {
      window.removeEventListener('pointermove', update);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', update);
    window.addEventListener('pointerup', stop);
  }

  private handleDoubleClick(band: 'low' | 'mid' | 'high') {
    const val = band === 'high' ? EQ_UI_DEFAULTS.high : band === 'low' ? EQ_UI_DEFAULTS.low : EQ_UI_DEFAULTS.mid;
    if (band === 'low') this.low = val;
    if (band === 'mid') this.mid = val;
    if (band === 'high') this.high = val;

    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('eq-change', {
        detail: { band, value: val },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <div class="eq-container">
        ${this.renderStrip('low', 'Cello Body', this.low, 0.85)}
        ${this.renderStrip('mid', 'Harp Mid', this.mid, 0.7)}
        ${this.renderStrip('high', 'Air Ceiling', this.high, 0.5)}
      </div>
    `;
  }

  private renderStrip(band: 'low' | 'mid' | 'high', label: string, value: number, scaleFactor: number) {
    const vizHeight = Math.min(100, this.audioLevel * 100 * scaleFactor);

    return html`
      <div class="eq-strip">
        <div
          class="slider-track"
          @pointerdown=${(e: PointerEvent) => this.handlePointerDown(e, band)}
          @dblclick=${() => this.handleDoubleClick(band)}
          title="Drag vertically or double-click to reset"
        >
          <div class="viz-bar" style="height: ${vizHeight}%"></div>
          <div class="slider-fill" style="height: ${value * 100}%"></div>
          <div class="slider-handle" style="bottom: ${value * 100}%"></div>
        </div>
        <div class="strip-label">${label}</div>
      </div>
    `;
  }
}
