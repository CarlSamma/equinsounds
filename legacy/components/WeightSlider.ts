
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('weight-slider')
export class WeightSlider extends LitElement {
  static styles = css`
    :host {
      cursor: ew-resize;
      position: relative;
      width: 100%;
      height: 24px;
      display: flex;
      align-items: center;
      touch-action: none;
      user-select: none;
    }
    .slider-container {
      position: relative;
      width: 100%;
      height: 1px;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 2px;
      overflow: visible;
    }
    .status-led {
      position: absolute;
      left: -14px;
      top: 50%;
      transform: translateY(-50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.05);
      transition: all 0.3s ease;
    }
    .status-led.active {
      background: var(--slider-color);
      box-shadow: 0 0 6px var(--slider-color);
    }
    .center-mark {
      position: absolute;
      left: 50%;
      top: -4px;
      width: 1px;
      height: 10px;
      background: rgba(255, 255, 255, 0.2);
      z-index: 1;
    }
    .track-fill {
      position: absolute;
      top: 0;
      height: 100%;
      background: var(--slider-color, #fff);
      box-shadow: 0 0 10px var(--slider-color, #fff);
      transition: background 0.3s ease, box-shadow 0.3s ease;
    }
    .handle {
      position: absolute;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 3px;
      height: 12px;
      background: #fff;
      border-radius: 1px;
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.5);
      z-index: 10;
      pointer-events: none;
    }
    .audio-glow {
      position: absolute;
      top: 50%;
      left: 0;
      height: 100%;
      width: 100%;
      transform: translateY(-50%);
      background: #fff;
      opacity: 0;
      filter: blur(4px);
      pointer-events: none;
    }
  `;

  @property({ type: Number }) value = 0; // -2 to 2
  @property({ type: String }) color = '#fff';
  @property({ type: Number }) audioLevel = 0;

  private dragStartPos = 0;
  private dragStartValue = 0;

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.dragStartPos = e.clientX;
    this.dragStartValue = this.value;
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    (this as any).classList.add('active');
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = (this as any).getBoundingClientRect();
    const delta = ((e.clientX - this.dragStartPos) / rect.width) * 4; // Range is now 4 (-2 to 2)
    this.value = Math.max(-2, Math.min(2, this.dragStartValue + delta));
    (this as any).dispatchEvent(new CustomEvent('input'));
  }

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    (this as any).classList.remove('active');
  }

  private handleDoubleClick() {
    this.value = 0;
    (this as any).dispatchEvent(new CustomEvent('input'));
  }

  render() {
    // 0 is 50%, -2 is 0%, 2 is 100%
    const handlePosPercent = ((this.value + 2) / 4) * 100;
    const isNegative = this.value < 0;
    const activeColor = isNegative ? '#ff4400' : this.color;
    const isActive = Math.abs(this.value) > 0.05;
    
    // Fill calculation: from center (50%) to handle position
    const fillWidth = Math.abs(this.value / 4) * 100;
    const fillLeft = isNegative ? handlePosPercent : 50;

    const audioOpacity = isActive ? this.audioLevel * 0.8 : 0;

    return html`
      <div 
        class="slider-container" 
        style="--slider-color: ${activeColor}"
        @pointerdown=${this.handlePointerDown}
        @dblclick=${this.handleDoubleClick}>
        <div class="status-led ${isActive ? 'active' : ''}"></div>
        <div class="center-mark"></div>
        <div class="audio-glow" style="opacity: ${audioOpacity}; background: ${activeColor}"></div>
        <div class="track-fill" style="left: ${fillLeft}%; width: ${fillWidth}%"></div>
        <div class="handle" style="left: ${handlePosPercent}%; background: ${isNegative ? '#ff4400' : '#fff'}"></div>
      </div>
    `;
  }
}
