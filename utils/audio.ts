
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// (encode/createBlob removed in Tier-4 dead-code quarantine — unreferenced;
//  they also carried a stale 16 kHz mimeType. Frozen WAV encoding lives in utils/Frozen.ts.)

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const frameCount = data.length / 2 / numChannels;
  const buffer = ctx.createBuffer(
    numChannels,
    frameCount,
    sampleRate,
  );

  const dataInt16 = new Int16Array(data.buffer);
  const l = dataInt16.length;
  const dataFloat32 = new Float32Array(l);
  for (let i = 0; i < l; i++) {
    dataFloat32[i] = dataInt16[i] / 32768.0;
  }

  // Extract interleaved channels
  for (let i = 0; i < numChannels; i++) {
    const channelData = buffer.getChannelData(i);
    for (let j = 0; j < frameCount; j++) {
      channelData[j] = dataFloat32[j * numChannels + i];
    }
  }

  return buffer;
}

export { decode, decodeAudioData };
