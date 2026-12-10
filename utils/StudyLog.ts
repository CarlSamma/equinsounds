/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tier-3 study session logger (pure core; transport injected for testability).
 * One session = header (horse/condition/operator/versions/stimulus hash/device/
 * calibration) + append-only event stream (ISO wall clock + monotonic clock),
 * exported as JSON packet or flattened CSV. Transport to the server's
 * /api/study/* endpoints is wired in index.tsx; rigs use a memory transport.
 *
 * Privacy: horse_id must be pseudonymised by the operator (no owner names in
 * the export). Blinded condition codes (e.g. A/B) are recommended for trials.
 */
import type { CalibrationRecord } from './Safety.ts';

export interface StudyHeader {
  sessionId: string;
  horseId: string;
  conditionCode: string;
  operatorId: string;
  startedAtIso: string;
  versions: { app: string; liveModel: string; reasoningModel: string };
  stimulus: { type: 'frozen' | 'live-studio' | 'none'; sha256Hex?: string; fileName?: string };
  device: { label: string; masterVolume: number };
  calibration: CalibrationRecord | null;
}

export interface StudyEvent {
  seq: number;
  wallIso: string;
  monoSec: number;
  type: string;
  data: Record<string, unknown>;
}

export interface StudyPacket {
  header: StudyHeader;
  events: StudyEvent[];
  stoppedAtIso: string | null;
  durationSec: number | null;
  stopReason: string | null;
}

export type StudyTransport = (kind: 'header' | 'events', payload: unknown) => void | Promise<void>;

const SESSION_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

export function sanitizeSessionId(id: unknown): string | null {
  return typeof id === 'string' && SESSION_ID_RE.test(id) ? id : null;
}

export function makeSessionId(rand: () => string): string {
  return rand();
}

function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

export function eventsToCsv(events: StudyEvent[]): string {
  const lines = ['seq,wallIso,monoSec,type,dataJson'];
  for (const e of events) {
    lines.push([String(e.seq), csvEscape(e.wallIso), e.monoSec.toFixed(3), csvEscape(e.type), csvEscape(JSON.stringify(e.data))].join(','));
  }
  return lines.join('\n') + '\n';
}

export function packetToJson(packet: StudyPacket): string {
  return JSON.stringify(packet, null, 2);
}

/** Minimal SLM-log summarizer: row count + head/tail lines (reference, not re-analysis). */
export function summarizeSlmText(text: string): { rows: number; head: string[]; tail: string[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return {
    rows: lines.length,
    head: lines.slice(0, 3),
    tail: lines.slice(-3),
  };
}

export class StudySessionLogger {
  private header: StudyHeader | null = null;
  private events: StudyEvent[] = [];
  private seq = 0;
  private monoStart = 0;
  lastPacket: StudyPacket | null = null;

  private transport: StudyTransport;
  private nowIso: () => string;
  private monoNow: () => number;

  constructor(
    transport: StudyTransport = () => undefined,
    nowIso: () => string = () => new Date().toISOString(),
    monoNow: () => number = () => performance.now() / 1000,
  ) {
    this.transport = transport;
    this.nowIso = nowIso;
    this.monoNow = monoNow;
  }

  get active(): boolean { return this.header !== null; }
  get currentHeader(): StudyHeader | null { return this.header; }

  start(header: StudyHeader): StudyPacket {
    if (!sanitizeSessionId(header.sessionId)) throw new Error(`Invalid sessionId: ${header.sessionId}`);
    this.header = header;
    this.events = [];
    this.seq = 0;
    this.monoStart = this.monoNow();
    void this.transport('header', header);
    this.log('session-start', { horseId: header.horseId, conditionCode: header.conditionCode, stimulus: header.stimulus });
    return this.snapshot(null, null);
  }

  log(type: string, data: Record<string, unknown> = {}): StudyEvent | null {
    if (!this.header) return null;
    const ev: StudyEvent = {
      seq: ++this.seq,
      wallIso: this.nowIso(),
      monoSec: +(this.monoNow() - this.monoStart).toFixed(3),
      type,
      data,
    };
    this.events.push(ev);
    void this.transport('events', [ev]);
    return ev;
  }

  stop(reason: string): StudyPacket {
    if (!this.header) throw new Error('No active study session');
    const packet = this.snapshot(this.nowIso(), reason);
    this.log('session-stop', { reason, durationSec: packet.durationSec });
    packet.events = [...this.events];
    packet.durationSec = packet.events.length ? this.events[this.events.length - 1].monoSec : 0;
    this.lastPacket = packet;
    this.header = null;
    this.events = [];
    return packet;
  }

  private snapshot(stoppedAtIso: string | null, stopReason: string | null): StudyPacket {
    if (!this.header) throw new Error('No active study session');
    return {
      header: this.header,
      events: [...this.events],
      stoppedAtIso,
      durationSec: stoppedAtIso ? +(this.monoNow() - this.monoStart).toFixed(3) : null,
      stopReason,
    };
  }

  exportLastJson(): string {
    if (!this.lastPacket) throw new Error('No completed study packet to export');
    return packetToJson(this.lastPacket);
  }

  exportLastCsv(): string {
    if (!this.lastPacket) throw new Error('No completed study packet to export');
    return eventsToCsv(this.lastPacket.events);
  }
}
