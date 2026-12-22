// Procedural Web Audio API sound design (zero external audio files / 404s).

class AcademyAudioEngine {
  private ctx: AudioContext | null = null;
  levels = { master: 65, music: 35, effects: 75 };
  private master?: GainNode;
  private music?: GainNode;
  private effects?: GainNode;
  constructor() {
    try {
      for (const k of Object.keys(
        this.levels,
      ) as (keyof typeof this.levels)[]) {
        const v = localStorage.getItem('volume:' + k);
        if (v !== null && +v >= 0 && +v <= 100) this.levels[k] = +v;
      }
    } catch {}
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else if (this.enabled) void this.ctx?.resume();
    });
  }
  volume(key: keyof typeof this.levels, v: number) {
    this.levels[key] = v;
    try {
      localStorage.setItem('volume:' + key, String(v));
    } catch {}
    if (this.ctx && this.enabled)
      this[key]?.gain.setTargetAtTime(v / 100, this.ctx.currentTime, 0.08);
  }
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureContext();
    }
    if (this.ctx) {
      this.master?.gain.setTargetAtTime(
        next ? this.levels.master / 100 : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const c = (this.ctx = new AudioCtx());
        this.master = c.createGain();
        this.master.connect(c.destination);
        this.music = c.createGain();
        this.music.connect(this.master);
        this.effects = c.createGain();
        this.effects.connect(this.master);
        for (const k of ['master', 'music', 'effects'] as const)
          this[k]!.gain.value = this.levels[k] / 100;
        for (const f of [110, 164.81, 220.3, 261.63, 329.63]) {
          const o = c.createOscillator(),
            a = c.createGain(),
            lfo = c.createOscillator(),
            depth = c.createGain();
          o.frequency.value = f;
          a.gain.value = 0.024;
          depth.gain.value = 0.022;
          lfo.frequency.value = f / 3300;
          lfo.connect(depth).connect(a.gain);
          o.connect(a).connect(this.music);
          o.start();
          lfo.start();
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playSpellChime(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.0001, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.48);
      osc.connect(gain);
      gain.connect(this.effects!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.5);
    });
  }

  public playWaxStamp(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.effects!);
    osc.start(now);
    osc.stop(now + 0.26);
    setTimeout(() => this.playSpellChime(), 110);
  }

  public playParchmentFlip(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.12;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 1.6;
    noise.connect(filter);
    filter.connect(this.effects!);
    noise.start();
  }

  public playBubble(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.effects!);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playOrbCatch(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.07, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.35);
      osc.connect(gain);
      gain.connect(this.effects!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.38);
    });
  }
}

export const academyAudio = new AcademyAudioEngine();
