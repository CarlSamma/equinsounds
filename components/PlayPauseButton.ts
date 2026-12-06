
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { svg, css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { PlaybackState } from '../types';

@customElement('play-pause-button')
export class PlayPauseButton extends LitElement {

  @property({ type: String }) playbackState: PlaybackState = 'stopped';

  static styles = css`
    :host {
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      width: 36px;
      height: 36px;
    }
    svg {
      width: 100%;
      height: 100%;
    }
    .icon {
      fill: none;
      stroke: #ede7dc;
      stroke-width: 2.5;
      transition: stroke 0.2s ease, stroke-width 0.2s ease;
    }
    :host(:hover) .icon {
      stroke: #d4a359;
      stroke-width: 3.5;
    }
    .loader {
      stroke: #d4a359;
      stroke-dasharray: 40;
      animation: dash 1s linear infinite;
    }
    @keyframes dash {
      to { stroke-dashoffset: -80; }
    }
  `;

  render() {
    return html`
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="45" stroke="rgba(255,255,255,0.1)" fill="none" />
        ${this.renderIcon()}
      </svg>
    `;
  }

  private renderIcon() {
    if (this.playbackState === 'playing') {
      return svg`
        <rect class="icon" x="35" y="30" width="8" height="40" />
        <rect class="icon" x="57" y="30" width="8" height="40" />
      `;
    } else if (this.playbackState === 'loading') {
      return svg`<circle class="icon loader" cx="50" cy="50" r="20" />`;
    } else {
      return svg`<path class="icon" d="M40 30L70 50L40 70V30Z" />`;
    }
  }
}
