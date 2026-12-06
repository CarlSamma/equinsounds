/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('weight-knob')
export class WeightKnob extends LitElement {
  static styles = css`
    :host {
      cursor: ns-resize;
      position: relative;
      width: 100%;
      aspect-ratio: 1;
      display: block;
      touch-action: none;
      outline: none;
    }
    :host(:focus-visible) svg {
      filter: drop-shadow(0 0 8px var(--active-color, #d4a359));
    }
    svg {
      width: 100%;
      height: 100%;
      display: block;
      transition: filter 0.18s ease;
    }
    .track {
      fill: none;
      stroke: rgba(237, 231, 220, 0.1);
      stroke-width: 3;
      stroke-linecap: round;
    }
    .value-arc {
      fill: none;
      stroke-width: 4;
      stroke-linecap: round;
    }
    .dial-core {
      fill: #1a1b18;
      stroke: rgba(237, 231, 220, 0.12);
      stroke-width: 1;
    }
    .needle {
      stroke: #ede7dc;
      stroke-width: 2.2;
      stroke-linecap: round;
    }
    .level-ring {
      fill: none;
      stroke-width: 1;
      opacity: 0.25;
    }
    .center-dot {
      fill: rgba(237, 231, 220, 0.18);
      transition: fill 0.2s ease;
    }
    .center-dot.active {
      fill: var(--active-color);
    }
  `;

  @property({ type: Number }) value = 0;
  @property({ type: String }) color = '#d4a359';
  @property({ type: Number }) audioLevel = 0;

  private dragStartValue = 0;
  private dragStartPos = 0;

  connectedCallback() {
    super.connectedCallback();
    (this as unknown as HTMLElement).tabIndex = 0;
    (this as unknown as HTMLElement).addEventListener('keydown', this.handleKeyDown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    (this as unknown as HTMLElement).removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    let step = 0.08;
    if (e.shiftKey) step = 0.25;

    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        e.preventDefault();
        this.value = Math.min(2, Number((this.value + step).toFixed(2)));
        this.dispatchInput();
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        e.preventDefault();
        this.value = Math.max(-2, Number((this.value - step).toFixed(2)));
        this.dispatchInput();
        break;
      case 'Home':
        e.preventDefault();
        this.value = -2;
        this.dispatchInput();
        break;
      case 'End':
        e.preventDefault();
        this.value = 2;
        this.dispatchInput();
        break;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        this.value = 0;
        this.dispatchInput();
        break;
    }
  };

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const step = e.shiftKey ? 0.15 : 0.05;
    this.value = Math.max(-2, Math.min(2, Number((this.value + dir * step).toFixed(2))));
    this.dispatchInput();
  }

  private dispatchInput() {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('input'));
  }

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    (this as unknown as HTMLElement).focus();
    this.dragStartPos = e.clientY;
    this.dragStartValue = this.value;
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (e: PointerEvent) => {
    const delta = (this.dragStartPos - e.clientY) * 0.014;
    this.value = Math.max(-2, Math.min(2, Number((this.dragStartValue + delta).toFixed(2))));
    this.dispatchInput();
  };

  private handlePointerUp = () => {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  };

  private describeArc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
    const start = this.polarToCartesian(x, y, radius, endAngle);
    const end = this.polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = Math.abs(endAngle - startAngle) <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y].join(' ');
  }

  private polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return { x: centerX + radius * Math.cos(angleInRadians), y: centerY + radius * Math.sin(angleInRadians) };
  }

  render() {
    const center = 50;
    const radius = 36;
    const neutralAngle = 0;
    const currentAngle = (this.value / 2) * 135;
    const needleStart = this.polarToCartesian(center, center, 9, currentAngle);
    const needlePos = this.polarToCartesian(center, center, radius - 5, currentAngle);
    const isActive = Math.abs(this.value) > 0.05;
    const activeColor = this.value < 0 ? '#7d6e63' : this.color;
    const arcPath =
      this.value >= 0
        ? this.describeArc(center, center, radius, neutralAngle, currentAngle)
        : this.describeArc(center, center, radius, currentAngle, neutralAngle);

    return html`
      <svg
        viewBox="0 0 100 100"
        @pointerdown=${this.handlePointerDown}
        @wheel=${this.handleWheel}
        @dblclick=${() => {
          this.value = 0;
          this.dispatchInput();
        }}
        role="slider"
        aria-valuemin="-2"
        aria-valuemax="2"
        aria-valuenow=${this.value.toFixed(2)}
        style="--active-color: ${activeColor}"
      >
        <path class="track" d="${this.describeArc(center, center, radius, -135, 135)}" />
        ${Math.abs(this.value) > 0.01 ? html`<path class="value-arc" stroke="${activeColor}" d="${arcPath}" />` : ''}
        <circle class="dial-core" cx=${center} cy=${center} r="26" />
        <line class="needle" x1=${needleStart.x} y1=${needleStart.y} x2=${needlePos.x} y2=${needlePos.y} />
        <circle
          class="level-ring"
          cx=${center}
          cy=${center}
          r=${radius + 4 + this.audioLevel * 6}
          stroke="${activeColor}"
          style="opacity: ${0.08 + this.audioLevel * 0.45}"
        />
        <circle class="center-dot ${isActive ? 'active' : ''}" cx=${center} cy=${center} r="3.5" style="--active-color: ${activeColor}" />
      </svg>
    `;
  }
}
