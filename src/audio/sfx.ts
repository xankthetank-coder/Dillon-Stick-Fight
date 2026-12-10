import type { AudioEngine } from './engine';

/**
 * Synthesized sound effects. Every sound is built from oscillators and filtered noise: no samples.
 * Each function schedules nodes into `out` starting at time `t` and returns its duration in seconds.
 */

type Out = AudioNode;
type Wave = OscillatorType;

function env(e: AudioEngine, out: Out, t: number, peak: number, attack: number, decay: number, curve = 'exp'): GainNode {
  const g = e.ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  else g.gain.linearRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(e: AudioEngine, out: Out, t: number, wave: Wave, f0: number, f1: number, peak: number, attack: number, decay: number) {
  const o = e.ctx!.createOscillator();
  o.type = wave;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + decay);
  o.connect(env(e, out, t, peak, attack, decay));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function noise(
  e: AudioEngine,
  out: Out,
  t: number,
  peak: number,
  attack: number,
  decay: number,
  filter: BiquadFilterType,
  f0: number,
  f1 = f0,
  q = 1,
) {
  const ctx = e.ctx!;
  const src = ctx.createBufferSource();
  src.buffer = e.noiseBuf;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const bq = ctx.createBiquadFilter();
  bq.type = filter;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  src.connect(bq);
  bq.connect(env(e, out, t, peak, attack, decay));
  const offset = Math.random() * 0.8;
  src.start(t, offset);
  src.stop(t + attack + decay + 0.05);
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const SFX = {
  footstep(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.35, 0.004, 0.06, 'lowpass', rnd(380, 560), 160, 1.2);
    tone(e, out, t, 'sine', rnd(90, 110), 55, 0.18, 0.003, 0.05);
    return 0.08;
  },
  swing(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.32, 0.03, 0.12, 'bandpass', rnd(500, 700), rnd(1700, 2100), 2.5);
    return 0.16;
  },
  swingHeavy(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.42, 0.05, 0.2, 'bandpass', rnd(260, 340), rnd(900, 1100), 2.2);
    return 0.26;
  },
  hitFlesh(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'sine', rnd(150, 180), 45, 0.75, 0.002, 0.12);
    noise(e, out, t, 0.5, 0.002, 0.07, 'lowpass', 1600, 400, 0.8);
    return 0.15;
  },
  hitPan(e: AudioEngine, out: Out, t: number) {
    // a ringing "bonk": inharmonic partials
    tone(e, out, t, 'triangle', 620, 600, 0.45, 0.002, 0.45);
    tone(e, out, t, 'sine', 1490, 1460, 0.2, 0.002, 0.3);
    tone(e, out, t, 'sine', 160, 60, 0.5, 0.002, 0.1);
    return 0.5;
  },
  hitBlade(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.45, 0.002, 0.09, 'highpass', 2400, 1200, 0.7);
    tone(e, out, t, 'sine', 140, 50, 0.6, 0.002, 0.1);
    return 0.13;
  },
  pistol(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.9, 0.001, 0.13, 'lowpass', 5200, 700, 0.7);
    tone(e, out, t, 'sine', 210, 55, 0.8, 0.001, 0.11);
    return 0.16;
  },
  smg(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.6, 0.001, 0.07, 'bandpass', 2600, 900, 0.9);
    tone(e, out, t, 'square', 180, 70, 0.25, 0.001, 0.05);
    return 0.09;
  },
  shotgun(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 1, 0.002, 0.32, 'lowpass', 3600, 260, 0.6);
    tone(e, out, t, 'sine', 130, 38, 1, 0.002, 0.22);
    // pump-action clack shortly after
    noise(e, out, t + 0.32, 0.25, 0.002, 0.03, 'highpass', 3000, 3000, 1);
    noise(e, out, t + 0.42, 0.25, 0.002, 0.03, 'highpass', 2500, 2500, 1);
    return 0.48;
  },
  nailgun(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'square', 1400, 300, 0.18, 0.001, 0.05);
    noise(e, out, t, 0.45, 0.001, 0.06, 'highpass', 1800, 900, 1);
    return 0.08;
  },
  crossbow(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'triangle', 240, 150, 0.6, 0.002, 0.22);
    tone(e, out, t, 'sawtooth', 480, 300, 0.12, 0.002, 0.08);
    noise(e, out, t + 0.01, 0.2, 0.01, 0.12, 'bandpass', 1200, 2400, 3);
    return 0.26;
  },
  launch(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'sine', 160, 55, 0.95, 0.003, 0.18);
    noise(e, out, t, 0.45, 0.003, 0.12, 'lowpass', 900, 200, 1);
    return 0.22;
  },
  tok(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'triangle', rnd(700, 900), 400, 0.25, 0.001, 0.05);
    return 0.07;
  },
  impactWall(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.28, 0.001, 0.05, 'bandpass', rnd(1800, 3000), 1200, 1.5);
    return 0.07;
  },
  explosion(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 1, 0.005, 1.3, 'lowpass', 2600, 90, 0.7);
    noise(e, out, t, 0.6, 0.002, 0.18, 'highpass', 1500, 600, 0.6);
    tone(e, out, t, 'sine', 75, 28, 1, 0.005, 0.9);
    return 1.35;
  },
  pickup(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'square', 660, 660, 0.16, 0.002, 0.06);
    tone(e, out, t + 0.07, 'square', 990, 990, 0.16, 0.002, 0.09);
    return 0.18;
  },
  health(e: AudioEngine, out: Out, t: number) {
    [523, 659, 784, 1047].forEach((f, i) => tone(e, out, t + i * 0.06, 'sine', f, f, 0.3, 0.004, 0.18));
    return 0.45;
  },
  death(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'square', rnd(300, 360), 70, 0.22, 0.004, 0.3);
    noise(e, out, t, 0.5, 0.003, 0.22, 'lowpass', 1400, 200, 1);
    return 0.34;
  },
  playerDeath(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'sawtooth', 220, 40, 0.35, 0.005, 0.9);
    tone(e, out, t, 'sine', 110, 30, 0.6, 0.005, 1);
    noise(e, out, t, 0.5, 0.003, 0.4, 'lowpass', 1200, 100, 1);
    return 1.05;
  },
  empty(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.3, 0.001, 0.025, 'highpass', 3500, 3500, 2);
    noise(e, out, t + 0.07, 0.2, 0.001, 0.02, 'highpass', 3000, 3000, 2);
    return 0.12;
  },
  sizzle(e: AudioEngine, out: Out, t: number) {
    noise(e, out, t, 0.12, 0.01, 0.12, 'highpass', 4000, 6000, 0.7);
    return 0.14;
  },
  countdown(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'sine', 660, 660, 0.4, 0.004, 0.16);
    tone(e, out, t, 'triangle', 1320, 1320, 0.1, 0.004, 0.1);
    return 0.2;
  },
  fight(e: AudioEngine, out: Out, t: number) {
    [220, 277, 330, 440].forEach((f) => tone(e, out, t, 'sawtooth', f, f * 0.98, 0.14, 0.005, 0.5));
    noise(e, out, t, 0.6, 0.002, 0.3, 'lowpass', 3000, 200, 0.7);
    tone(e, out, t, 'sine', 110, 50, 0.8, 0.004, 0.35);
    return 0.6;
  },
  multiKill(e: AudioEngine, out: Out, t: number) {
    [784, 988, 1175].forEach((f, i) => tone(e, out, t + i * 0.05, 'square', f, f, 0.12, 0.002, 0.1));
    return 0.3;
  },
  roundClear(e: AudioEngine, out: Out, t: number) {
    const notes = [392, 523, 659, 784, 1047];
    notes.forEach((f, i) => {
      tone(e, out, t + i * 0.09, 'triangle', f, f, 0.32, 0.005, 0.3);
      tone(e, out, t + i * 0.09, 'square', f * 2, f * 2, 0.04, 0.005, 0.15);
    });
    [523, 659, 784].forEach((f) => tone(e, out, t + 0.5, 'triangle', f, f, 0.22, 0.01, 0.9));
    return 1.5;
  },
  gameOver(e: AudioEngine, out: Out, t: number) {
    [392, 349, 311, 262].forEach((f, i) => tone(e, out, t + i * 0.22, 'triangle', f, f * 0.99, 0.32, 0.01, 0.4));
    tone(e, out, t + 0.88, 'sine', 131, 65, 0.4, 0.01, 1.1);
    return 2;
  },
  ui(e: AudioEngine, out: Out, t: number) {
    tone(e, out, t, 'sine', 880, 1200, 0.18, 0.002, 0.05);
    return 0.07;
  },
} satisfies Record<string, (e: AudioEngine, out: Out, t: number) => number>;

export type SfxId = keyof typeof SFX;

/** Plays a sound without position (menus, stings, countdown). */
export function playUi(e: AudioEngine, id: SfxId, gain = 1) {
  e.play((out, t) => SFX[id](e, out, t), gain, 0, 'ui');
}

/** Continuous loops for the chainsaw and flamethrower. */
export interface Loop {
  out: GainNode;
  pan: StereoPannerNode | null;
  stop(): void;
}

export function startLoop(e: AudioEngine, kind: 'chainsaw' | 'flame'): Loop | null {
  const ctx = e.ctx;
  if (!ctx || ctx.state !== 'running') return null;
  const out = ctx.createGain();
  out.gain.value = 0;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) {
    out.connect(pan);
    pan.connect(e.sfx);
  } else out.connect(e.sfx);
  const nodes: AudioScheduledSourceNode[] = [];
  const t = ctx.currentTime;
  if (kind === 'chainsaw') {
    // Two detuned saws through a growly lowpass, chopped by a fast LFO.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    lp.Q.value = 4;
    const chop = ctx.createGain();
    chop.gain.value = 0.55;
    for (const f of [96, 101]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      nodes.push(o);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 34;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.4;
    lfo.connect(lfoGain);
    lfoGain.connect(chop.gain);
    nodes.push(lfo);
    lp.connect(chop);
    const n = ctx.createBufferSource();
    n.buffer = e.noiseBuf;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 1.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.18;
    n.connect(bp);
    bp.connect(ng);
    ng.connect(chop);
    nodes.push(n);
    chop.connect(out);
  } else {
    // Roaring filtered noise with a slow wobble.
    const n = ctx.createBufferSource();
    n.buffer = e.noiseBuf;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    nodes.push(lfo);
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'lowpass';
    rumble.frequency.value = 220;
    const rg = ctx.createGain();
    rg.gain.value = 1.4;
    n.connect(bp);
    n.connect(rumble);
    rumble.connect(rg);
    const mix = ctx.createGain();
    mix.gain.value = 0.7;
    bp.connect(mix);
    rg.connect(mix);
    mix.connect(out);
    nodes.push(n);
  }
  for (const s of nodes) s.start(t);
  return {
    out,
    pan,
    stop() {
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0, now, 0.04);
      for (const s of nodes) s.stop(now + 0.25);
      window.setTimeout(() => {
        out.disconnect();
        pan?.disconnect();
      }, 400);
    },
  };
}
