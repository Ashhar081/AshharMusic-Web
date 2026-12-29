import { EQ_BAND_FREQS_HZ } from './constants';

/**
 * Web Audio API 15-Band Parametric Equalizer + Loudness Normalizer engine.
 * Connects lazily on first user play gesture to satisfy browser autoplay rules.
 */
class AshharAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private compressor: DynamicsCompressorNode | null = null;
  private outputGain: GainNode | null = null;
  private boundElement: HTMLAudioElement | null = null;
  private connected = false;
  private lastEqEnabled = false;
  private lastGains: number[] = EQ_BAND_FREQS_HZ.map(() => 0);
  private lastNorm = false;

  attach(audioEl: HTMLAudioElement): boolean {
    if (this.connected && this.boundElement === audioEl) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.sourceNode) {
        try {
          this.sourceNode.disconnect();
        } catch {
          // ignore
        }
      }
      this.sourceNode = this.ctx.createMediaElementSource(audioEl);
      this.filters = EQ_BAND_FREQS_HZ.map((freq, idx) => {
        const f = this.ctx!.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BAND_FREQS_HZ.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = idx === 0 || idx === EQ_BAND_FREQS_HZ.length - 1 ? 0.7 : 2.1;
        f.gain.value = 0;
        return f;
      });
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.015;
      this.compressor.release.value = 0.25;

      this.outputGain = this.ctx.createGain();
      this.outputGain.gain.value = 1;

      let prev: AudioNode = this.sourceNode;
      for (const filter of this.filters) {
        prev.connect(filter);
        prev = filter;
      }
      prev.connect(this.compressor);
      this.compressor.connect(this.outputGain);
      this.outputGain.connect(this.ctx.destination);

      this.boundElement = audioEl;
      this.connected = true;
      this.applyEq(this.lastEqEnabled, this.lastGains);
      this.applyNormalization(this.lastNorm);
      return true;
    } catch {
      return false;
    }
  }

  applyEq(enabled: boolean, gainsDb: number[]): void {
    this.lastEqEnabled = enabled;
    this.lastGains = [...gainsDb];
    if (!this.connected || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.filters.forEach((filter, idx) => {
      const target = enabled ? Math.max(-12, Math.min(12, Number(gainsDb[idx] ?? 0))) : 0;
      filter.gain.setTargetAtTime(target, now, 0.04);
    });
  }

  applyNormalization(enabled: boolean): void {
    this.lastNorm = enabled;
    if (!this.connected || !this.compressor || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.compressor.ratio.setTargetAtTime(enabled ? 4.5 : 1, now, 0.05);
    this.compressor.threshold.setTargetAtTime(enabled ? -16 : 0, now, 0.05);
  }

  getSampleRate(): number {
    return this.ctx?.sampleRate || 48000;
  }

  isAttached(): boolean {
    return this.connected;
  }
}

export const audioEngine = new AshharAudioEngine();
