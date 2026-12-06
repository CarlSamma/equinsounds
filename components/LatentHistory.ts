
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement, svg } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import type { LatentSeed } from '../types';

interface DeckSlot {
    seed: LatentSeed;
    enabled: boolean;
}

@customElement('latent-history')
export class LatentHistory extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      width: 72px;
      height: 100%;
      overflow: hidden;
      position: relative;
      background: rgba(17, 18, 16, 0.72);
      border-right: 1px solid rgba(237, 231, 220, 0.08);
      pointer-events: auto;
      z-index: 500;
      backdrop-filter: blur(10px);
    }

    .deck {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 12px 0;
      background: rgba(0, 0, 0, 0.25);
      border-bottom: 1px solid rgba(237, 231, 220, 0.08);
      min-height: 80px;
    }

    .deck-slot {
      width: 36px;
      height: 36px;
      border: 1px solid rgba(212, 163, 89, 0.28);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
      position: relative;
      background: rgba(237, 231, 220, 0.03);
      overflow: hidden;
    }

    .deck-slot:hover {
      border-color: #d4a359;
    }

    .deck-slot.occupied {
      border-color: rgba(212, 163, 89, 0.5);
    }

    .deck-slot.active {
      border-color: #d4a359;
      background: rgba(212, 163, 89, 0.16);
    }

    .deck-slot.paused {
      opacity: 0.6;
      border-style: solid;
      border-color: rgba(237, 231, 220, 0.2);
      background: rgba(0, 0, 0, 0.2);
    }

    .deck-slot.empty {
      border-style: dashed;
      opacity: 0.45;
    }

    .status-icon {
      position: absolute;
      bottom: -2px;
      right: -2px;
      width: 14px;
      height: 14px;
      background: #111210;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid rgba(212, 163, 89, 0.35);
      z-index: 3;
    }

    .deck-slot.active .status-icon {
      border-color: #d4a359;
      color: #d4a359;
    }

    .deck-slot svg {
      width: 16px;
      height: 16px;
      fill: currentColor;
    }

    .main-icon {
      color: rgba(237, 231, 220, 0.78);
      z-index: 2;
    }
    .deck-slot.active .main-icon {
      color: #d4a359;
    }
    .deck-slot.paused .main-icon {
      color: rgba(237, 231, 220, 0.4);
    }

    .deck-wave {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0.35;
      z-index: 1;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.5;
    }

    .deck-label {
      font-size: 0.56rem;
      color: #a69e90;
      letter-spacing: 0.04em;
      margin-bottom: 2px;
      font-weight: 600;
    }

    .label {
      font-size: 0.58rem;
      color: #a69e90;
      letter-spacing: 0.06em;
      padding: 10px 0;
      font-weight: 600;
      text-align: center;
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      border-left: 1px solid rgba(237, 231, 220, 0.08);
      height: fit-content;
      margin: 10px auto;
    }

    .stream-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 0.85rem 0;
      overflow-y: auto;
      scrollbar-width: none;
      mask-image: linear-gradient(to bottom, transparent, black 5%, black 95%, transparent);
    }
    .stream-container::-webkit-scrollbar {
      display: none;
    }

    .seed-chip {
      min-height: 48px;
      width: 50px;
      background: rgba(237, 231, 220, 0.03);
      border: 1px solid rgba(212, 163, 89, 0.24);
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      cursor: pointer;
      transition: transform 0.2s ease, border-color 0.2s ease;
      position: relative;
      animation: slideIn 0.4s ease-out;
      overflow: hidden;
      flex-shrink: 0;
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(-16px) scale(0.9);
      }
      to {
        opacity: 1;
        transform: translateX(0) scale(1);
      }
    }

    .seed-chip:hover {
      background: rgba(212, 163, 89, 0.1);
      border-color: #d4a359;
      transform: scale(1.06);
      z-index: 10;
    }

    .seed-chip.in-deck {
      border-color: #d4a359;
      background: rgba(212, 163, 89, 0.12);
    }

    .chip-wave {
      width: 40px;
      height: 22px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.5;
      stroke-linecap: round;
      opacity: 0.85;
    }

    .time-code {
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      font-size: 0.52rem;
      opacity: 0.72;
      margin-top: 2px;
    }

    .in-deck-marker {
      position: absolute;
      top: 3px;
      right: 3px;
      width: 5px;
      height: 5px;
      background: #d4a359;
      border-radius: 50%;
    }
  `;

  @state() private seeds: LatentSeed[] = [];
  @state() private deck: [DeckSlot | null, DeckSlot | null] = [null, null];

  public addSeed(seed: LatentSeed) {
    this.seeds = [seed, ...this.seeds].slice(0, 15);
  }

  private toggleFromDeck(seed: LatentSeed) {
    const deckIndex = this.deck.findIndex(s => s?.seed.id === seed.id);
    
    if (deckIndex >= 0) {
        // Remove if already in deck
        const newDeck: [DeckSlot | null, DeckSlot | null] = [...this.deck];
        newDeck[deckIndex] = null;
        this.deck = newDeck;
    } else {
        // Add to first empty slot or shift (FIFO)
        const newDeck: [DeckSlot | null, DeckSlot | null] = [...this.deck];
        const newEntry: DeckSlot = { seed, enabled: true };
        
        if (newDeck[0] === null) newDeck[0] = newEntry;
        else if (newDeck[1] === null) newDeck[1] = newEntry;
        else {
            // FIFO: Shift left
            newDeck[0] = newDeck[1];
            newDeck[1] = newEntry;
        }
        this.deck = newDeck;
    }
    this.emitActiveSeeds();
  }

  private toggleEnabled(index: 0 | 1, e: Event) {
      e.stopPropagation();
      const slot = this.deck[index];
      if (slot) {
          const newDeck: [DeckSlot | null, DeckSlot | null] = [...this.deck];
          newDeck[index] = { ...slot, enabled: !slot.enabled };
          this.deck = newDeck;
          this.emitActiveSeeds();
      }
  }

  private removeFromDeck(index: 0 | 1) {
      const newDeck: [DeckSlot | null, DeckSlot | null] = [...this.deck];
      newDeck[index] = null;
      this.deck = newDeck;
      this.emitActiveSeeds();
  }

  private emitActiveSeeds() {
      // Only emit seeds that are present AND enabled
      const activeSeeds = this.deck
        .filter(s => s !== null && s.enabled)
        .map(s => s!.seed);
        
      (this as any).dispatchEvent(new CustomEvent('active-seeds-changed', { 
        detail: activeSeeds,
        bubbles: true,
        composed: true
      }));
  }

  // Generate a pseudo-random sinewave path based on seed ID
  private generateWavePath(id: string, width: number, height: number): string {
      const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      let d = `M 0 ${height/2}`;
      const points = 10;
      const step = width / points;
      
      for (let i = 1; i <= points; i++) {
          const x = i * step;
          const amplitude = (height/2) * 0.8;
          // Use hash to vary frequency/phase
          const freq = 0.5 + (hash % 5) * 0.2; 
          const phase = (hash % 10) * 0.5;
          const y = (height/2) + Math.sin(i * freq + phase) * amplitude * (Math.sin(i * 0.5) * 0.8); // Modulation
          d += ` L ${x} ${y}`;
      }
      return d;
  }

  render() {
    return html`
      <div class="deck">
        <div class="deck-label">LOOP A</div>
        ${this.renderSlot(0)}
        
        <div class="deck-label" style="margin-top:4px">LOOP B</div>
        ${this.renderSlot(1)}
      </div>

      <div class="label">
        HISTORY
      </div>
      <div class="stream-container">
        ${this.seeds.map((seed) => {
           const inDeck = this.deck.some(s => s?.seed.id === seed.id);
           const wavePath = this.generateWavePath(seed.id, 40, 24);
           
           return html`
            <div 
              class="seed-chip ${classMap({ 'in-deck': inDeck })}"
              style="border-color: ${inDeck ? '#9bf4eb' : seed.dominantColor}; color: ${inDeck ? '#9bf4eb' : seed.dominantColor}"
              @click=${() => this.toggleFromDeck(seed)}
              title="${inDeck ? 'Remove from Active Loop' : 'Add to Active Loop'}"
            >
              ${inDeck ? html`<div class="in-deck-marker"></div>` : ''}
              
              <svg class="chip-wave" viewBox="0 0 40 24">
                  <path d="${wavePath}" />
              </svg>
              <div class="time-code">${seed.id.slice(-4)}</div>
            </div>
           `;
        })}
      </div>
    `;
  }

  private renderSlot(index: 0 | 1) {
      const slot = this.deck[index];
      const classes = {
          'deck-slot': true,
          'empty': !slot,
          'occupied': !!slot,
          'active': !!slot && slot.enabled,
          'paused': !!slot && !slot.enabled
      };

      const wavePath = slot ? this.generateWavePath(slot.seed.id, 36, 36) : '';

      return html`
        <div class="${classMap(classes)}" 
             @click=${() => this.removeFromDeck(index)}
             title="${slot ? 'Click to Remove. Use small icon to Pause.' : 'Empty Loop Slot'}">
             
             ${slot ? html`
                <svg class="deck-wave" viewBox="0 0 36 36" style="color: ${slot.enabled ? '#9bf4eb' : '#fff'}">
                    <path d="${wavePath}" />
                </svg>
                <div class="main-icon">
                    ${svg`<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>`}
                </div>
                <div class="status-icon" @click=${(e: Event) => this.toggleEnabled(index, e)} title="${slot.enabled ? 'Pause Seed' : 'Activate Seed'}">
                    ${slot.enabled 
                        ? svg`<svg viewBox="0 0 24 24"><path d="M9 16h2V8H9v8zm4-8v8h2V8h-2z"/></svg>` 
                        : svg`<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`}
                </div>
             ` : ''}
        </div>
      `;
  }
}
