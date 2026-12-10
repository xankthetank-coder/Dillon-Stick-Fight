import { AUDIO } from '../config/game';
import { settings } from '../stats/settings';
import { RateLimiter } from './spatial';

type Ctx = AudioContext;

/**
 * Owns the AudioContext and the output chain (voices -> sfx gain -> master gain -> compressor -> speakers).
 * Nothing is created until `unlock()` runs inside a user gesture, as browsers (iOS especially) require.
 */
export class AudioEngine {
  ctx: Ctx | null = null;
  private master!: GainNode;
  sfx!: GainNode;
  /** Separate bus for menu clicks and stings (not affected by distance). */
  ui!: GainNode;
  noiseBuf!: AudioBuffer;
  private voices = 0;
  private limiter = new RateLimiter();
  private unsub: (() => void) | null = null;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Call from a user gesture (tap / click / key). Safe to call repeatedly. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC({ latencyHint: 'interactive' });
        this.ctx = ctx;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 10;
        comp.ratio.value = 5;
        comp.attack.value = 0.003;
        comp.release.value = 0.2;
        comp.connect(ctx.destination);
        this.master = ctx.createGain();
        this.master.connect(comp);
        this.sfx = ctx.createGain();
        this.sfx.connect(this.master);
        this.ui = ctx.createGain();
        this.ui.connect(this.master);
        this.noiseBuf = makeNoise(ctx);
        this.applySettings();
        this.unsub = settings().subscribe(() => this.applySettings());
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) void this.ctx.suspend();
          else void this.ctx.resume();
        });
      }
      if (this.ctx.state !== 'running') void this.ctx.resume();
    } catch {
      this.ctx = null; // audio is optional
    }
  }

  private applySettings() {
    if (!this.ctx) return;
    const s = settings().get();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.masterVolume, t, 0.02);
    this.sfx.gain.setTargetAtTime(s.sfxVolume, t, 0.02);
    this.ui.gain.setTargetAtTime(s.sfxVolume, t, 0.02);
  }

  /** Rate limit by id (see AUDIO.minRepeat). */
  allow(id: string, group: string): boolean {
    const interval = AUDIO.minRepeat[group] ?? 0;
    return interval <= 0 || this.limiter.allow(id, this.now(), interval);
  }

  /**
   * Plays a one-shot: allocates gain + stereo pan into the sfx (or ui) bus and lets `build` schedule nodes
   * into it. Dropped when audio is locked, the sound is inaudible, or the voice cap is hit.
   * `build` returns the sound's length, used to free the voice slot and disconnect afterwards.
   */
  play(build: (out: AudioNode, t: number) => number, gain: number, pan = 0, bus: 'sfx' | 'ui' = 'sfx'): boolean {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || gain < 0.01 || this.voices >= AUDIO.maxVoices) return false;
    const g = ctx.createGain();
    g.gain.value = gain;
    const target = bus === 'ui' ? this.ui : this.sfx;
    let p: StereoPannerNode | null = null;
    if (pan !== 0 && ctx.createStereoPanner) {
      p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(target);
    } else {
      g.connect(target);
    }
    let dur = 0.5;
    try {
      dur = build(g, ctx.currentTime + 0.005);
    } catch {
      /* a broken sound shouldn't break the game */
    }
    this.voices++;
    window.setTimeout(() => {
      this.voices--;
      g.disconnect();
      p?.disconnect();
    }, dur * 1000 + 250);
    return true;
  }

  destroy() {
    this.unsub?.();
  }
}

function makeNoise(ctx: Ctx): AudioBuffer {
  const len = ctx.sampleRate * 1.5;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

let engine: AudioEngine | null = null;
export function audio(): AudioEngine {
  if (!engine) engine = new AudioEngine();
  return engine;
}

/** Hooks the first user gestures to unlock audio. Call once at startup. */
export function installAudioUnlock() {
  const unlock = () => audio().unlock();
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
}
