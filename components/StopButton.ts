
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';

@customElement('stop-button')
export class StopButton extends LitElement {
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
    .square {
      fill: none;
    }
  `;

  render() {
    return html`
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="45" stroke="rgba(255,255,255,0.1)" fill="none" />
        <rect class="icon square" x="35" y="35" width="30" height="30" />
      </svg>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'stop-button': StopButton
  }
}
