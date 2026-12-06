/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

interface PentatonicNote {
  label: string;
  freq: number;
  degree: string;
}

const C_MAJOR_PENTATONIC: PentatonicNote[] = [
  { label: 'C3', freq: 130.81, degree: 'Root' },
  { label: 'D3', freq: 146.83, degree: '2nd' },
  { label: 'E3', freq: 164.81, degree: '3rd' },
  { label: 'G3', freq: 196.0, degree: '5th' },
  { label: 'A3', freq: 220.0, degree: '6th' },
  { label: 'C4', freq: 261.63, degree: 'Root' },
  { label: 'D4', freq: 293.66, degree: '2nd' },
  { label: 'E4', freq: 329.63, degree: '3rd' },
  { label: 'G4', freq: 392.0, degree: '5th' },
  { label: 'A4', freq: 440.0, degree: '6th' },
  { label: 'C5', freq: 523.25, degree: 'Oct' },
];

const VOICINGS = [
  { name: 'Open Fifth C–G', freqs: [130.81, 196.0, 261.63, 392.0], promptHint: 'Open C-G fifth drone, serene stability' },
  { name: 'Warm C6/9', freqs: [130.81, 220.0, 293.66, 329.63], promptHint: 'Warm C major 6/9 felt-piano chord voicing' },
  { name: 'Gentle Sus2', freqs: [130.81, 146.83, 196.0, 293.66], promptHint: 'Gentle suspended C-D-G nylon harp arpeggio' },
  { name: 'Grounded Cello', freqs: [130.81, 164.81, 196.0], promptHint: 'Soft sustained low cello C-E-G triad' },
];

@customElement('pentatonic-lattice')
export class PentatonicLattice extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }

    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .timbre-switch {
      display: flex;
      gap: 4px;
      background: rgba(237, 231, 220, 0.04);
      padding: 3px;
      border-radius: 7px;
      border: 1px solid rgba(237, 231, 220, 0.1);
    }

    .timbre-btn {
      background: transparent;
      border: none;
      color: #a69e90;
      font-size: 0.7rem;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 5px;
      cursor: pointer;
      white-space: nowrap;
    }

    .timbre-btn.active {
      background: #d4a359;
      color: #111210;
    }

    .voicing-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .voicing-btn {
      background: rgba(237, 231, 220, 0.04);
      border: 1px solid rgba(237, 231, 220, 0.12);
      color: #ede7dc;
      font-size: 0.68rem;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }

    .voicing-btn:hover {
      border-color: rgba(212, 163, 89, 0.5);
    }

    .voicing-btn.active {
      background: rgba(212, 163, 89, 0.18);
      border-color: #d4a359;
      color: #ede7dc;
    }

    .keys-grid {
      display: grid;
      grid-template-columns: repeat(11, minmax(0, 1fr));
      gap: 6px;
    }

    .key-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      height: 76px;
      padding: 8px 4px;
      background: linear-gradient(180deg, rgba(35, 37, 32, 0.95) 0%, rgba(23, 24, 21, 0.98) 100%);
      border: 1px solid rgba(237, 231, 220, 0.14);
      border-radius: 8px;
      color: #ede7dc;
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
    }

    .key-btn:hover {
      border-color: rgba(212, 163, 89, 0.6);
      transform: translateY(-2px);
    }

    .key-btn.lit {
      background: rgba(212, 163, 89, 0.22);
      border-color: #d4a359;
      transform: translateY(1px);
    }

    .note-name {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-variant-numeric: tabular-nums;
      font-size: 0.72rem;
      font-weight: 700;
    }

    .note-deg {
      font-size: 0.58rem;
      color: #a69e90;
    }

    @media (max-width: 720px) {
      .keys-grid {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
    }
  `;

  @property({ type: String }) activeVoicing = 'Open Fifth C–G';
  @state() private timbre: 'harp' | 'felt' = 'harp';
  @state() private litNotes: Set<string> = new Set();

  private playNote(note: PentatonicNote) {
    this.litNotes = new Set(this.litNotes).add(note.label);
    setTimeout(() => {
      const next = new Set(this.litNotes);
      next.delete(note.label);
      this.litNotes = next;
    }, 650);

    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('play-pentatonic-note', {
        detail: { freq: note.freq, label: note.label, timbre: this.timbre },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private triggerVoicing(v: (typeof VOICINGS)[number]) {
    this.activeVoicing = v.name;
    v.freqs.forEach((freq, idx) => {
      setTimeout(() => {
        (this as unknown as HTMLElement).dispatchEvent(
          new CustomEvent('play-pentatonic-note', {
            detail: { freq, label: v.name, timbre: this.timbre },
            bubbles: true,
            composed: true,
          }),
        );
      }, idx * 240);
    });
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('voicing-selected', {
        detail: { name: v.name, promptHint: v.promptHint },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <div class="toolbar">
        <div class="voicing-row">
          ${VOICINGS.map(
            (v) => html`
              <button
                type="button"
                class="voicing-btn ${this.activeVoicing === v.name ? 'active' : ''}"
                @click=${() => this.triggerVoicing(v)}
              >
                ${v.name}
              </button>
            `,
          )}
        </div>

        <div class="timbre-switch" role="group" aria-label="Audition Timbre">
          <button
            type="button"
            class="timbre-btn ${this.timbre === 'harp' ? 'active' : ''}"
            @click=${() => (this.timbre = 'harp')}
          >
            Nylon Harp
          </button>
          <button
            type="button"
            class="timbre-btn ${this.timbre === 'felt' ? 'active' : ''}"
            @click=${() => (this.timbre = 'felt')}
          >
            Felt Piano
          </button>
        </div>
      </div>

      <div class="keys-grid">
        ${C_MAJOR_PENTATONIC.map(
          (note) => html`
            <button
              type="button"
              class="key-btn ${this.litNotes.has(note.label) ? 'lit' : ''}"
              @click=${() => this.playNote(note)}
              title="Audition ${note.label} (${Math.round(note.freq)} Hz) through warm barn reverb"
            >
              <span class="note-name">${note.label}</span>
              <span class="note-deg">${note.degree}</span>
            </button>
          `,
        )}
      </div>
    `;
  }
}
