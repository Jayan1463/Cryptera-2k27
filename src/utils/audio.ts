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
  private bed?: GainNode;
  private ambience?: OscillatorNode;
  private chamber = 0;
  private reading = false;
  room(index: number, reading: boolean) {
    this.chamber = Math.max(0, index);
    this.reading = reading;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.bed?.gain.setTargetAtTime(reading ? 0.36 : 1, t, 0.65);
    this.ambience?.frequency.setTargetAtTime(
      [110, 82.41, 73.42, 98, 130.81, 87.31, 164.81][this.chamber] ?? 110,
      t,
      0.5,
    );
  }
  private enabled = false;
  private suspendTimer = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    window.clearTimeout(this.suspendTimer);
    if (!next)
      this.suspendTimer = window.setTimeout(() => {
        if (!this.enabled) void this.ctx?.suspend();
      }, 500);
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
        this.master.gain.value = 0;
        this.bed = c.createGain();
        this.bed.connect(this.music);
        // Original six-beat miniature. Overlapping string envelopes sustain the harmony.
        const strings = c.createPeriodicWave(
          new Float32Array(6),
          new Float32Array([0, 1, 0.38, 0.24, 0.14, 0.065]),
        );
        const voice = (
          note: number,
          start: number,
          duration: number,
          lead = false,
        ) => {
          const osc = c.createOscillator(),
            gain = c.createGain();
          if (!lead) osc.setPeriodicWave(strings);
          osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(
            lead ? 0.068 : 0.034,
            start + (lead ? 0.035 : 0.85),
          );
          gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
          osc.connect(gain).connect(this.bed!);
          if (lead) {
            const bell = c.createOscillator(),
              ring = c.createGain();
            bell.frequency.value = osc.frequency.value * 3.01;
            ring.gain.setValueAtTime(0.012, start);
            ring.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
            bell.connect(ring).connect(this.bed!);
            bell.start(start);
            bell.stop(start + 0.66);
          }
          osc.start(start);
          osc.stop(start + duration);
        };
        const score = [
          [45, 52, 60, 76, 81, 83, 84],
          [41, 48, 57, 81, 76, 72, 77],
          [38, 45, 53, 74, 77, 81, 88],
          [40, 47, 56, 83, 80, 76, 71],
          [45, 52, 60, 72, 76, 79, 83],
          [48, 55, 64, 88, 86, 84, 79],
          [43, 50, 59, 83, 86, 81, 79],
          [38, 45, 53, 77, 81, 84, 88],
          [41, 48, 57, 89, 88, 84, 81],
          [36, 43, 52, 79, 76, 72, 74],
          [40, 47, 56, 76, 80, 83, 86],
          [45, 52, 60, 84, 83, 81, 76],
        ];
        let next = c.currentTime + 0.1,
          bar = 0;
        const schedule = () => {
          if (!this.enabled || document.hidden || next > c.currentTime + 0.5)
            return;
          next = Math.max(next, c.currentTime);
          score[bar++ % score.length].forEach((n, i) =>
            i < 3
              ? voice(n, next, 6)
              : voice(n, next + [0, 0.96, 1.44, 2.4][i - 3], 2.2, true),
          );
          next += 3.84;
        };
        schedule();
        window.setInterval(schedule, 300);
        for (const f of [110, 164.81]) {
          const o = c.createOscillator(),
            a = c.createGain(),
            lfo = c.createOscillator(),
            depth = c.createGain();
          o.frequency.value = f;
          a.gain.value = 0.024;
          depth.gain.value = 0.022;
          lfo.frequency.value = f / 3300;
          lfo.connect(depth).connect(a.gain);
          o.connect(a).connect(this.bed);
          if (f === 110) this.ambience = o;
          o.start();
          lfo.start();
        }
        this.room(this.chamber, this.reading);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private lastChime = -1000;
  public playSpellChime(): void {
    if (performance.now() - this.lastChime < 550) return;
    this.lastChime = performance.now();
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

  unseal() {
    if (!this.enabled || !this.ctx) return;
    this.playWaxStamp();
    const c = this.ctx;
    const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const air = c.createBufferSource();
    air.buffer = buffer;
    const filter = c.createBiquadFilter(),
      gain = c.createGain();
    filter.frequency.setValueAtTime(110, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1100, c.currentTime + 1.8);
    gain.gain.setValueAtTime(0.65, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 2.8);
    air.connect(filter).connect(gain).connect(this.effects!);
    air.start();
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

  star(note: number, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + delay;
    const osc = c.createOscillator(),
      gain = c.createGain();
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.1, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    osc.connect(gain).connect(this.effects!);
    osc.start(t);
    osc.stop(t + 1.61);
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
