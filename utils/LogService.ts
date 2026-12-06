
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export interface LogEntry {
  timestamp: string;
  model: string;
  type: 'REASONING' | 'GENERATIVE';
  action: string;
  payload: any;
}

class LogService extends EventTarget {
  private logs: LogEntry[] = [];

  addLog(model: string, type: 'REASONING' | 'GENERATIVE', action: string, payload: any) {
    const entry: LogEntry = {
      timestamp: new Date().toLocaleTimeString(),
      model,
      type,
      action,
      payload
    };
    this.logs.push(entry);
    this.dispatchEvent(new CustomEvent('log-added', { detail: entry }));
  }

  getLogs() {
    return [...this.logs];
  }

  clear() {
    this.logs = [];
    this.dispatchEvent(new CustomEvent('log-cleared'));
  }

  download() {
    const data = JSON.stringify(this.logs, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-session-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export const logService = new LogService();
