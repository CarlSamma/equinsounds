
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('velvet-slider')
export class VelvetSlider extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      max-width: 400px;
      height: 48px;
      position: relative;
      touch-action: none;
      user-select: none;
      font-family: 'JetBrains Mono', monospace;
    }
    .track-wrapper {
      position: absolute;
      top: 50%;
      left: 0;
      width: 100%;
      height: 1px;
      transform: translateY(-50%);
      background: rgba(124, 212, 212, 0.1);
      border-radius: 1px;
      cursor: pointer;
    }
    .velvet-track {
      position: absolute;
      top: 0;
      left: 0;
      height: 100%;
      background: linear-gradient(90deg, rgba(32, 99, 99, 0.5) 0%, #7cd4d4 100%);
      border-radius: 1px;
      box-shadow: 0 0 10px rgba(124, 212, 212, 0.3);
    }
    .handle {
      position: absolute;
      top: 50%;
      width: 8px;
      height: 16px;
      background: #9bf4eb;
      border-radius: 2px;
      transform: translate(-50%, -50%);
      box-shadow: 0 0 12px rgba(155, 244, 235, 0.6), inset 0 0 4px rgba(0,0,0,0.3);
      border: 1px solid rgba(0,0,0,0.2);
      pointer-events: none;
      transition: transform 0.1s ease;
    }
    .handle::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 50%;
      width: 1px;
      height: 10px;
      background: rgba(0,0,0,0.1);
      transform: translateX(-50%);
    }
    .labels {
      position: absolute;
      top: -18px;
      width: 100%;
      display: flex;
      justify-content: space-between;
      font-size: 0.45rem;
      font-weight: 800;
      color: rgba(255, 255, 255, 0.4);
      text-transform: uppercase;
      letter-spacing: 0.1em;
      pointer-events: none;
    }
    .labels span.active {
      color: #9bf4eb;
      text-shadow: 0 0 5px rgba(155, 244, 235, 0.5);
    }
  `;

  @property({ type: Number }) value = 0.5;

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.updateFromEvent(e);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.updateFromEvent(e);
  }

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private updateFromEvent(e: PointerEvent) {
    const rect = (this as any).getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    this.value = x / rect.width;
    (this as any).dispatchEvent(new CustomEvent('input', { detail: this.value }));
  }

  render() {
    const percent = this.value * 100;
    return html`
      <div class="labels">
        <span class="${this.value < 0.3 ? 'active' : ''}">ABYSSAL</span>
        <span class="${this.value >= 0.4 && this.value <= 0.6 ? 'active' : ''}">THERMOCLINE</span>
        <span class="${this.value > 0.8 ? 'active' : ''}">SURFACE</span>
      </div>
      <div class="track-wrapper" @pointerdown=${this.handlePointerDown}>
        <div class="velvet-track" style="width: ${percent}%"></div>
        <div class="handle" style="left: ${percent}%"></div>
      </div>
    `;
  }
}
