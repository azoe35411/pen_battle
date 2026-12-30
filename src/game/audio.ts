/**
 * Procedural Web Audio Foley Engine for High-Tech Desktop Pen Flicking
 * Synthesizes titanium/alloy clacks, rubber grip braking skids, carbon taps,
 * energy-snap flick release, and crisp floor drops with zero external files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastContactAt = 0;
  private lastTickStep = -1;

  constructor(muted = false) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playFlick(powerNorm: number): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const gainVal = 0.13 + powerNorm * 0.2;

    // Crisp mechanical release transient
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900 + powerNorm * 1500, now);
    filter.Q.setValueAtTime(3.2, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(gainVal, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    src.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.075);

    // Subtle harmonic pulse
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 + powerNorm * 200, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.065);

    const oscEnv = ctx.createGain();
    oscEnv.gain.setValueAtTime(gainVal * 0.42, now);
    oscEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(oscEnv);
    oscEnv.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playAimTick(step: number): void {
    if (step === this.lastTickStep || step <= 0) return;
    this.lastTickStep = step;
    const ctx = this.ensureReady();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580 + step * 135, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.025, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  public resetAimTick(): void {
    this.lastTickStep = -1;
  }

  public playCollision(
    kind: 'pen_pen' | 'pen_desk' | 'pen_rubber' | 'pen_floor',
    intensity: number,
  ): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const nowMs = performance.now();
    if (nowMs - this.lastContactAt < 22 && intensity < 0.42) return;
    this.lastContactAt = nowMs;

    const v = Math.min(1, Math.max(0.05, intensity));
    const now = ctx.currentTime;

    if (kind === 'pen_pen') {
      // Crisp titanium / anodized alloy ring clack
      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      const baseFreq = 1650 + (Math.random() - 0.5) * 320;
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.54, now + 0.06);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(v * 0.25, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.072);

      osc1.connect(env);
      env.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.08);

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, now);
      bp.Q.setValueAtTime(3.6, now);
      const ne = ctx.createGain();
      ne.gain.setValueAtTime(v * 0.2, now);
      ne.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

      n.connect(bp);
      bp.connect(ne);
      ne.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.03);
    } else if (kind === 'pen_rubber') {
      // Muted silicone rubber grip thump & brake bite
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.055);
      const env = ctx.createGain();
      env.gain.setValueAtTime(v * 0.16, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (kind === 'pen_desk' || kind === 'pen_floor') {
      // Solid composite bench / steel floor knock
      const isFloor = kind === 'pen_floor';
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f = (isFloor ? 132 : 255) * (0.9 + Math.random() * 0.2);
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.44, now + (isFloor ? 0.14 : 0.07));

      const env = ctx.createGain();
      env.gain.setValueAtTime(v * (isFloor ? 0.3 : 0.18), now);
      env.gain.exponentialRampToValueAtTime(0.001, now + (isFloor ? 0.15 : 0.075));

      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (isFloor ? 0.16 : 0.08));

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(isFloor ? 620 : 1200, now);
      lp.Q.setValueAtTime(2.0, now);
      const ne = ctx.createGain();
      ne.gain.setValueAtTime(v * 0.14, now);
      ne.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

      n.connect(lp);
      lp.connect(ne);
      ne.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.042);
    }
  }

  public playFallOff(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.08, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(lp);
    lp.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playResultChime(victory: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 329.63, 261.63];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, start);
      env.gain.linearRampToValueAtTime(0.12, start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, start + 0.44);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
