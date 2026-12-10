
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, state, query } from 'lit/decorators.js';
import { logService, LogEntry } from '../utils/LogService';

@customElement('live-log-sidebar')
export class LiveLogSidebar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      width: 100%;
      font-family: var(--font-mono, 'JetBrains Mono', monospace);
      color: #a69e90;
      overflow: hidden;
    }
    .header {
      padding: 1rem 1.2rem;
      background: rgba(17, 18, 16, 0.9);
      border-bottom: 1px solid rgba(237, 231, 220, 0.1);
      font-size: 0.7rem;
      font-weight: 700;
      color: #d4a359;
      letter-spacing: 0.06em;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;
    }
    .log-container {
      flex: 1;
      overflow-y: auto;
      padding: 1rem;
      display: flex;
      flex-direction: column-reverse;
      gap: 0.85rem;
      scrollbar-width: thin;
      scrollbar-color: rgba(212, 163, 89, 0.2) transparent;
    }
    .entry {
      border: 1px solid rgba(237, 231, 220, 0.1);
      padding: 0.65rem 0.75rem;
      background: rgba(255, 255, 255, 0.02);
      border-radius: 8px;
      animation: fadeIn 0.25s ease-out;
    }
    @keyframes fadeIn { from { opacity: 0; transform: translateX(-4px); } to { opacity: 1; transform: translateX(0); } }
    .meta {
      font-size: 0.6rem;
      display: flex;
      gap: 0.6rem;
      margin-bottom: 0.45rem;
      align-items: center;
      flex-wrap: wrap;
    }
    .timestamp { color: #7a7368; }
    .type { font-weight: 700; padding: 1px 5px; border-radius: 3px; font-size: 0.56rem; }
    .type.REASONING { color: #111210; background: #7fa68a; }
    .type.GENERATIVE { color: #111210; background: #d4a359; }
    .action { color: #ede7dc; font-weight: 600; }
    .payload {
      font-size: 0.62rem;
      color: #a69e90;
      line-height: 1.45;
      word-break: break-word;
      white-space: pre-wrap;
      background: rgba(0, 0, 0, 0.28);
      padding: 0.5rem;
      border-radius: 6px;
      border: 1px solid rgba(237, 231, 220, 0.06);
    }
    .clear-btn {
      background: transparent;
      border: 1px solid rgba(212, 163, 89, 0.35);
      color: #d4a359;
      font-size: 0.64rem;
      padding: 4px 10px;
      cursor: pointer;
      border-radius: 5px;
      font-weight: 600;
    }
    .clear-btn:hover { background: #d4a359; color: #111210; }
    
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-thumb { background: rgba(212, 163, 89, 0.2); border-radius: 5px; }
  `;

  @state() private logs: LogEntry[] = [];

  connectedCallback() {
    super.connectedCallback();
    this.logs = [...logService.getLogs()].reverse();
    logService.addEventListener('log-added', () => {
      this.logs = [...logService.getLogs()].reverse();
    });
    logService.addEventListener('log-cleared', () => { this.logs = []; });
  }

  render() {
    return html`
      <div class="header">
        <span>Master Telemetry</span>
        <span>
          <button class="clear-btn" title="Download telemetry log as JSON" @click=${() => logService.download()}>Export JSON</button>
          <button class="clear-btn" @click=${() => logService.clear()}>Purge</button>
        </span>
      </div>
      <div class="log-container">
        ${this.logs.map(log => html`
          <div class="entry">
            <div class="meta">
              <span class="timestamp">${log.timestamp}</span>
              <span class="type ${log.type}">${log.type}</span>
              <span class="action">${log.action}</span>
            </div>
            <div class="payload">${this.formatPayload(log.payload)}</div>
          </div>
        `)}
      </div>
    `;
  }

  private formatPayload(p: any): string {
    if (typeof p === 'string') return p;
    try {
      return JSON.stringify(p, null, 2); // Full indentation, no truncation
    } catch {
      return '[Object Data]';
    }
  }
}
