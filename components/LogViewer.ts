
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { logService, LogEntry } from '../utils/LogService';

@customElement('log-viewer')
export class LogViewer extends LitElement {
  static styles = css`
    :host {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.85);
      backdrop-filter: blur(20px);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'JetBrains Mono', monospace;
    }
    .modal {
      width: 90%;
      max-width: 900px;
      height: 80vh;
      background: #0a0a0a;
      border: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      flex-direction: column;
      border-radius: 8px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      overflow: hidden;
    }
    .header {
      padding: 0.75rem 1rem;
      background: #111;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title {
      font-size: 0.7rem;
      font-weight: 700;
      color: #888;
      letter-spacing: 0.1em;
    }
    .controls {
      display: flex;
      gap: 0.5rem;
    }
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 1rem;
      font-size: 0.65rem;
      color: #aaa;
    }
    .entry {
      margin-bottom: 1rem;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.03);
    }
    .meta {
      display: flex;
      gap: 1rem;
      margin-bottom: 0.3rem;
    }
    .timestamp { color: #555; }
    .model { color: #fff; font-weight: 700; }
    .type { font-weight: 700; }
    .type.REASONING { color: #00ffff; }
    .type.GENERATIVE { color: #ff00ff; }
    .action { color: #eee; text-decoration: underline; }
    .payload {
      white-space: pre-wrap;
      word-break: break-all;
      color: #888;
      background: rgba(255, 255, 255, 0.02);
      padding: 0.5rem;
      border-radius: 4px;
      margin-top: 0.2rem;
    }
    button {
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #fff;
      padding: 0.3rem 0.6rem;
      font-size: 0.6rem;
      cursor: pointer;
      text-transform: uppercase;
      font-family: inherit;
    }
    button:hover { background: rgba(255, 255, 255, 0.1); }
    .close-btn { border-color: #ff4400; color: #ff4400; }
  `;

  @state() private logs: LogEntry[] = [];

  connectedCallback() {
    super.connectedCallback();
    this.logs = logService.getLogs();
    logService.addEventListener('log-added', () => {
      this.logs = logService.getLogs();
    });
  }

  private handleClose() {
    // Cast to any to avoid TypeScript error where dispatchEvent might not be recognized on LitElement in this environment
    (this as any).dispatchEvent(new CustomEvent('close'));
  }

  private handleDownload() {
    logService.download();
  }

  private handleClear() {
    logService.clear();
    this.logs = [];
  }

  render() {
    return html`
      <div class="modal">
        <div class="header">
          <div class="title">AI TRANSACTION LOGS (PROMPTS & PAYLOADS)</div>
          <div class="controls">
            <button @click=${this.handleClear}>Clear</button>
            <button @click=${this.handleDownload}>Download JSON</button>
            <button class="close-btn" @click=${this.handleClose}>Close</button>
          </div>
        </div>
        <div class="content">
          ${this.logs.length === 0 ? html`<div style="text-align: center; padding: 2rem; opacity: 0.3;">NO TRANSACTIONS RECORDED</div>` : ''}
          ${this.logs.map(log => html`
            <div class="entry">
              <div class="meta">
                <span class="timestamp">[${log.timestamp}]</span>
                <span class="type ${log.type}">${log.type}</span>
                <span class="model">${log.model}</span>
                <span class="action">${log.action}</span>
              </div>
              <div class="payload">${typeof log.payload === 'string' ? log.payload : JSON.stringify(log.payload, null, 2)}</div>
            </div>
          `)}
        </div>
      </div>
    `;
  }
}
