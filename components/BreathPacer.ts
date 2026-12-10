/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { BreathPatternId } from '../types';

const PATTERNS: Record<BreathPatternId, { inhale: number; hold: number; exhale: number; label: string }> = {
  '4-2-6': { inhale: 4, hold: 2, exhale: 6, label: 'Slow 4-2-6 (beats)' },
  '4-4-4': { inhale: 4, hold: 4, exhale: 4, label: 'Box 4-4-4 (beats)' },
  '5-0-5': { inhale: 5, hold: 0, exhale: 5, label: 'Even 5-0-5 (beats)' },
};

@customElement('breath-pacer')
export class BreathPacer extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      width: 100%;
    }

    .mandala-stage {
      position: relative;
      width: 164px;
      height: 164px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .ring-outer {
      position: absolute;
      inset: 6px;
      border-radius: 50%;
      border: 1px solid rgba(237, 231, 220, 0.14);
    }

    .ring-breath {
      position: absolute;
      width: 136px;
      height: 136px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(127, 166, 138, 0.28) 0%, rgba(212, 163, 89, 0.08) 70%, transparent 100%);
      border: 1.5px solid rgba(127, 166, 138, 0.65);
      will-change: transform, opacity;
    }

    .center-copy {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      text-align: center;
      pointer-events: none;
    }

    .phase-label {
      font-family: var(--font-display, 'Fraunces', Georgia, serif);
      font-size: 1.05rem;
      font-weight: 600;
      color: #ede7dc;
    }

    .phase-timer {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.72rem;
      color: #a69e90;
    }

    .pattern-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .pattern-btn {
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.12);
      color: #a69e90;
      font-size: 0.68rem;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }

    .pattern-btn:hover {
      color: #ede7dc;
      border-color: rgba(237, 231, 220, 0.25);
    }

    .pattern-btn.active {
      background: rgba(127, 166, 138, 0.2);
      border-color: #7fa68a;
      color: #ede7dc;
    }

    .sway-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.72rem;
      color: #a69e90;
      cursor: pointer;
    }

    .sway-toggle input {
      accent-color: #7fa68a;
      cursor: pointer;
    }
  `;

  @property({ type: Number }) bpm = 56;
  @property({ type: String }) pattern: BreathPatternId = '4-2-6';
  @property({ type: Boolean }) running = true;
  @property({ type: Boolean }) gentleSwayEnabled = false;

  @state() private scale = 0.56;
  @state() private phaseText = 'Inhale';
  @state() private secondsRemaining = 4;

  private rafId = 0;
  private startTs = performance.now();

  connectedCallback() {
    super.connectedCallback();
    this.startTs = performance.now();
    this.tick();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this.rafId);
  }

  private tick = () => {
    this.rafId = requestAnimationFrame(this.tick);
    if (!this.running) return;

    const cfg = PATTERNS[this.pattern] || PATTERNS['4-2-6'];
    // Human-operator pacer: counts are BEATS (1 beat = 60/bpm s). At 56 BPM, 4-2-6 is a ~12.9 s cycle (~4.7/min). Equine entrainment untested.
    const beatSec = 60 / Math.max(40, this.bpm);
    const cycleSec = (cfg.inhale + cfg.hold + cfg.exhale) * beatSec;
    const elapsed = ((performance.now() - this.startTs) / 1000) % cycleSec;

    const inhaleEnd = cfg.inhale * beatSec;
    const holdEnd = inhaleEnd + cfg.hold * beatSec;

    if (elapsed < inhaleEnd) {
      const t = elapsed / inhaleEnd;
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      this.scale = 0.48 + eased * 0.5;
      this.phaseText = 'Inhale';
      this.secondsRemaining = Math.max(1, Math.ceil(inhaleEnd - elapsed));
    } else if (elapsed < holdEnd) {
      this.scale = 0.98;
      this.phaseText = 'Rest';
      this.secondsRemaining = Math.max(1, Math.ceil(holdEnd - elapsed));
    } else {
      const exhaleDur = cfg.exhale * beatSec;
      const t = (elapsed - holdEnd) / exhaleDur;
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      this.scale = 0.98 - eased * 0.5;
      this.phaseText = 'Exhale';
      this.secondsRemaining = Math.max(1, Math.ceil(cycleSec - elapsed));
    }

    if (this.gentleSwayEnabled) {
      const norm = (this.scale - 0.48) / 0.5;
      (this as unknown as HTMLElement).dispatchEvent(
        new CustomEvent('breath-sway', { detail: norm, bubbles: true, composed: true }),
      );
    }
  };

  private toggleRunning() {
    this.running = !this.running;
    if (this.running) {
      this.startTs = performance.now();
    }
  }

  render() {
    return html`
      <div
        class="mandala-stage"
        @click=${this.toggleRunning}
        title=${this.running ? 'Click to pause breath pacer' : 'Click to resume breath pacer'}
      >
        <div class="ring-outer"></div>
        <div
          class="ring-breath"
          style="transform: scale(${this.scale.toFixed(3)}); opacity: ${(0.55 + (this.scale - 0.48) * 0.6).toFixed(2)}"
        ></div>
        <div class="center-copy">
          <span class="phase-label">${this.running ? this.phaseText : 'Paused'}</span>
          <span class="phase-timer">${this.running ? `${this.secondsRemaining}s · ${this.bpm} BPM` : 'Tap to resume'}</span>
        </div>
      </div>

      <div class="pattern-row">
        ${(['4-2-6', '4-4-4', '5-0-5'] as BreathPatternId[]).map(
          (id) => html`
            <button
              type="button"
              class="pattern-btn ${this.pattern === id ? 'active' : ''}"
              @click=${() => {
                this.pattern = id;
                this.startTs = performance.now();
                (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('breath-config', { detail: { pattern: id, gentleSwayEnabled: this.gentleSwayEnabled, bpm: this.bpm }, bubbles: true, composed: true }));
              }}
            >
              ${id}
            </button>
          `,
        )}
      </div>

      <label class="sway-toggle">
        <input
          type="checkbox"
          .checked=${this.gentleSwayEnabled}
          @change=${(e: Event) => {
          this.gentleSwayEnabled = (e.target as HTMLInputElement).checked;
          (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('breath-config', { detail: { pattern: this.pattern, gentleSwayEnabled: this.gentleSwayEnabled, bpm: this.bpm }, bubbles: true, composed: true }));
        }}
        />
        <span>Gentle room-air LPF sway (human pacer)</span>
      </label>
    `;
  }
}
