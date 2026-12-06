
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('style-slider')
export class StyleSlider extends LitElement {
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
      width: 12px;
      height: calc(100% - 20px);
      background: rgba(245, 245, 220, 0.03);
      border: 1px solid rgba(245, 245, 220, 0.05);
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 5px;
    }
    .track-fill {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      background: linear-gradient(to top, #88a096, #00ffff); /* Sage to Neon Blue */
      transition: height 0.05s ease;
    }
    .handle {
      position: absolute;
      left: 50%;
      transform: translate(-50%, 50%);
      width: 20px;
      height: 4px;
      background: #f5f5dc;
      border-radius: 2px;
      box-shadow: 0 0 8px rgba(0, 255, 255, 0.4);
      z-index: 10;
      pointer-events: none;
    }
    .label {
      font-size: 0.45rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(245, 245, 220, 0.2);
      writing-mode: vertical-rl;
      text-align: center;
      height: 100%;
      position: absolute;
      left: -24px;
      top: 0;
      display: flex;
      justify-content: space-between;
      pointer-events: none;
    }
  `;

  @property({ type: Number }) value = 0.5;
  @property({ type: Number }) audioLevel = 0;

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
    const delta = (this.dragStartPos - e.clientY) / rect.height;
    this.value = Math.max(0, Math.min(1, this.dragStartValue + delta));
    (this as any).dispatchEvent(new CustomEvent('style-input', { detail: this.value }));
  }

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  render() {
    const percent = this.value * 100;
    return html`
      <div class="label">
        <span>COMPLEXITY</span>
        <span>QUIETUDE</span>
      </div>
      <div class="slider-container" @pointerdown=${this.handlePointerDown}>
        <div class="track-fill" style="height: ${percent}%"></div>
        <div class="handle" style="bottom: ${percent}%"></div>
      </div>
    `;
  }
}
