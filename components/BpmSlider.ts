
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('bpm-slider')
export class BpmSlider extends LitElement {
  static styles = css`
    :host {
      cursor: ns-resize;
      position: relative;
      width: 40px;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      touch-action: none;
      user-select: none;
    }
    .slider-container {
      position: relative;
      width: 6px;
      height: calc(100% - 20px);
      background: rgba(245, 245, 220, 0.05);
      border-radius: 3px;
      margin-bottom: 5px;
    }
    .track-fill {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      background: #00ffff;
      box-shadow: 0 0 8px rgba(0, 255, 255, 0.2);
      border-radius: 3px;
    }
    .handle {
      position: absolute;
      left: 50%;
      transform: translate(-50%, 50%);
      width: 12px;
      height: 4px;
      background: #f5f5dc;
      border-radius: 1px;
      z-index: 10;
      pointer-events: none;
    }
    .label {
      font-size: 0.45rem;
      font-weight: 700;
      color: rgba(245, 245, 220, 0.2);
      writing-mode: vertical-rl;
      text-align: center;
      height: 100%;
      position: absolute;
      left: 18px;
      top: 0;
      display: flex;
      justify-content: space-between;
      pointer-events: none;
    }
    .bpm-display {
      position: absolute;
      top: -15px;
      font-size: 0.5rem;
      color: #00ffff;
      font-weight: 700;
    }
  `;

  @property({ type: Number }) value = 75; 
  @property({ type: Number }) min = 40;
  @property({ type: Number }) max = 100;

  private dragStartPos = 0;
  private dragStartValue = 0;

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.dragStartPos = e.clientY;
    this.dragStartValue = this.value;
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = (this as any).shadowRoot?.querySelector('.slider-container')?.getBoundingClientRect();
    if (!rect) return;
    const deltaVal = ((this.dragStartPos - e.clientY) / rect.height) * (this.max - this.min);
    this.value = Math.max(this.min, Math.min(this.max, Math.round(this.dragStartValue + deltaVal)));
    (this as any).dispatchEvent(new CustomEvent('bpm-input', { detail: this.value }));
  }

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  render() {
    const percent = ((this.value - this.min) / (this.max - this.min)) * 100;
    return html`
      <div class="bpm-display">${this.value}</div>
      <div class="label">
        <span>${this.max}</span>
        <span>BPM</span>
        <span>${this.min}</span>
      </div>
      <div class="slider-container" @pointerdown=${this.handlePointerDown}>
        <div class="track-fill" style="height: ${percent}%"></div>
        <div class="handle" style="bottom: ${percent}%"></div>
      </div>
    `;
  }
}
