
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
/** Simple class for getting the current audio level and frequency bands. */
export class AudioAnalyser extends EventTarget {
  readonly node: AnalyserNode;
  private readonly freqData: Uint8Array;
  private rafId: number | null = null;
  constructor(context: AudioContext, externalNode?: AnalyserNode) {
    super();
    // Tier-1: prefer the helper's POST-DSP tap so the meter shows what is actually
    // heard (post compressor/limiter/master gain), not the pre-DSP source tap.
    this.node = externalNode ?? context.createAnalyser();
    this.node.fftSize = 256; // Smaller FFT for snappier EQ
    this.node.smoothingTimeConstant = 0.8;
    this.freqData = new Uint8Array(this.node.frequencyBinCount);
    this.loop = this.loop.bind(this);
  }
  
  getCurrentLevel() {
    this.node.getByteFrequencyData(this.freqData);
    const avg = this.freqData.reduce((a, b) => a + b, 0) / this.freqData.length;
    return avg / 0xff;
  }

  getBands(count: number) {
    this.node.getByteFrequencyData(this.freqData);
    const bandSize = Math.floor(this.freqData.length / count);
    const bands = new Array(count).fill(0);
    for (let i = 0; i < count; i++) {
      let sum = 0;
      for (let j = 0; j < bandSize; j++) {
        sum += this.freqData[i * bandSize + j];
      }
      bands[i] = (sum / bandSize) / 255;
    }
    return bands;
  }

  loop() {
    this.rafId = requestAnimationFrame(this.loop);
    
    const level = this.getCurrentLevel();
    this.dispatchEvent(new CustomEvent('audio-level-changed', { detail: level }));
    
    const bands = this.getBands(8);
    this.dispatchEvent(new CustomEvent('bands-changed', { detail: bands }));
  }
  
  start = this.loop;
  
  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
