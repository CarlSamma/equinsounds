/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tier-2 frozen-audio helpers (pure, rig-testable):
 *  - PCM16 WAV encoding of captured channel data
 *  - SHA-256 hashing (Web Crypto; injected for non-browser testability where needed)
 *  - Manifest construction (settings snapshot + audio stats + hashes)
 *
 * A frozen file is a *capture* of one live performance segment. It becomes a
 * reproducible stimulus only when replayed through the locked frozen player
 * at a calibrated level (WP2). The manifest records master volume at capture
 * because the capture tap is post-master-gain.
 */
import { floatPeakRms } from './Safety.ts';

export interface FrozenManifest {
  kind: 'abyssal-motion-frozen-capture';
  version: string;
  capturedAtIso: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  sampleFormat: 'pcm_s16le';
  sha256Hex: string;
  peakDbFs: number;
  rmsDbFs: number;
  settings: Record<string, unknown>;
  tempoDisclosure: string;
  scaleDisclosure: string;
}

export function encodeWavPcm16(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numCh = Math.max(1, channels.length);
  const frames = channels[0]?.length ?? 0;
  const bytes = new Uint8Array(44 + frames * numCh * 2);
  const dv = new DataView(bytes.buffer);
  const writeStr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[off + i] = s.charCodeAt(i); };
  writeStr(0, 'RIFF'); dv.setUint32(4, 36 + frames * numCh * 2, true); writeStr(8, 'WAVE');
  writeStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, numCh, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * numCh * 2, true);
  dv.setUint16(32, numCh * 2, true); dv.setUint16(34, 16, true);
  writeStr(36, 'data'); dv.setUint32(40, frames * numCh * 2, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numCh; c++) {
      const v = Math.max(-1, Math.min(1, channels[c][i]));
      dv.setInt16(o, Math.round(v * 32767), true);
      o += 2;
    }
  }
  return bytes;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildManifest(opts: {
  version: string;
  capturedAtIso: string;
  channels: Float32Array[];
  sampleRate: number;
  sha256Hex: string;
  settings: Record<string, unknown>;
}): FrozenManifest {
  // stats over first channel (documented) — peak/RMS of ch0
  const stats = floatPeakRms(opts.channels[0] ?? new Float32Array(0));
  return {
    kind: 'abyssal-motion-frozen-capture',
    version: opts.version,
    capturedAtIso: opts.capturedAtIso,
    durationSec: opts.channels[0] ? +(opts.channels[0].length / opts.sampleRate).toFixed(3) : 0,
    sampleRate: opts.sampleRate,
    channels: opts.channels.length,
    sampleFormat: 'pcm_s16le',
    sha256Hex: opts.sha256Hex,
    peakDbFs: stats.peakDbFs,
    rmsDbFs: stats.rmsDbFs,
    settings: opts.settings,
    tempoDisclosure:
      'Tempo setpoint as configured; generation API floors BPM at 60 (half-time prompting below 60). Delivered tempo of this capture is UNMEASURED — do not label with a tempo dose until verified by analysis.',
    scaleDisclosure:
      'Pentatonic-prompted; scale enum sent to the model is C_MAJOR_A_MINOR. Pitch content of this capture is UNMEASURED — verify by chroma analysis before any scale label.',
  };
}

export function downloadBytes(bytes: Uint8Array, filename: string, mime = 'audio/wav'): void {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
