/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('harmonic-slider')
export class HarmonicSlider extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      width: 148px;
      height: 22px;
      cursor: pointer;
      touch-action: none;
      user-select: none;
      gap: 8px;
    }
    .track-container {
      flex: 1;
      height: 100%;
      position: relative;
      display: flex;
      align-items: center;
    }
    .track {
      width: 100%;
      height: 3px;
      background: rgba(237, 231, 220, 0.14);
      border-radius: 2px;
    }
    .fill {
      position: absolute;
      left: 0;
      height: 3px;
      background: linear-gradient(90deg, #7fa68a, #d4a359);
      border-radius: 2px;
    }
    .knob {
      position: absolute;
      width: 10px;
      height: 10px;
      background: #ede7dc;
      border-radius: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      transition: transform 0.1s ease;
    }
    :host(:hover) .knob {
      transform: translate(-50%, -50%) scale(1.2);
    }
    .label {
      font-size: 0.64rem;
      font-weight: 500;
      color: #a69e90;
      white-space: nowrap;
    }
  `;

  @property({ type: Number }) value = 0.45;

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.updateFromEvent(e);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.updateFromEvent(e);
  };

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  };

  private updateFromEvent(e: PointerEvent) {
    const track = this.shadowRoot?.querySelector('.track-container');
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    this.value = Number((x / rect.width).toFixed(2));
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('change', { detail: this.value }));
  }

  render() {
    const percent = this.value * 100;
    return html`
      <span class="label">Cello</span>
      <div class="track-container" @pointerdown=${this.handlePointerDown}>
        <div class="track"></div>
        <div class="fill" style="width: ${percent}%"></div>
        <div class="knob" style="left: ${percent}%"></div>
      </div>
      <span class="label">Harp</span>
    `;
  }
}
