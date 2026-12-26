/**
 * Zero-asset procedural Web Audio synthesizer + gentle mobile haptics for Event Horizon.
 * Lazily unlocks on first user gesture; safely no-ops in headless/test environments.
 */

type AudioCtx = AudioContext;

let ctx: AudioCtx | null = null;
let noiseBuffer: AudioBuffer | null = null;
let enabled = true;

function getAudioContext(): AudioCtx | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(ac: AudioCtx): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) return noiseBuffer;
  const len = Math.floor(ac.sampleRate * 0.6);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function vibrate(pattern: number | number[]): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration errors
  }
}

function playTone(
  ac: AudioCtx,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    duration: number;
    delay?: number;
    gain: number;
    attack?: number;
  }
): void {
  const now = ac.currentTime + (opts.delay ?? 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
  }
  const atk = opts.attack ?? 0.008;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(opts.gain, now + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

export function setAudioEnabled(next: boolean): void {
  enabled = next;
}

export function isAudioEnabled(): boolean {
  return enabled;
}

export const sfx = {
  toggle(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'triangle', freqStart: 540, freqEnd: 680, duration: 0.045, gain: 0.045, attack: 0.004 });
  },

  move(steps = 1): void {
    const ac = getAudioContext();
    if (!ac) return;
    const dur = Math.min(0.24, 0.1 + steps * 0.025);
    const base = 240 + Math.min(4, steps) * 24;
    playTone(ac, { type: 'sine', freqStart: base, freqEnd: base * 1.45, duration: dur, gain: 0.055, attack: 0.015 });
    playTone(ac, {
      type: 'triangle',
      freqStart: base * 1.5,
      freqEnd: base * 2.0,
      duration: dur * 0.85,
      delay: 0.02,
      gain: 0.028,
      attack: 0.015,
    });
  },

  warp(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 180, freqEnd: 740, duration: 0.22, gain: 0.075, attack: 0.02 });
    playTone(ac, { type: 'sine', freqStart: 740, freqEnd: 260, duration: 0.28, delay: 0.18, gain: 0.065, attack: 0.01 });
    playTone(ac, { type: 'triangle', freqStart: 520, freqEnd: 960, duration: 0.32, delay: 0.06, gain: 0.035, attack: 0.03 });
    vibrate([15, 25, 20]);
  },

  diceTick(): void {
    const ac = getAudioContext();
    if (!ac) return;
    const pitch = 720 + Math.random() * 340;
    playTone(ac, { type: 'triangle', freqStart: pitch, freqEnd: pitch * 0.65, duration: 0.026, gain: 0.032, attack: 0.002 });
  },

  diceLock(index: 0 | 1, highlight = false): void {
    const ac = getAudioContext();
    if (!ac) return;
    const base = index === 0 ? 440 : 554.37;
    playTone(ac, { type: 'triangle', freqStart: base * 1.15, freqEnd: base, duration: 0.07, gain: 0.07, attack: 0.003 });
    if (highlight) {
      playTone(ac, { type: 'sine', freqStart: base * 2, freqEnd: base * 2.25, duration: 0.14, delay: 0.02, gain: 0.055 });
    }
    vibrate(10);
  },

  win(isBoss = false): void {
    const ac = getAudioContext();
    if (!ac) return;
    if (isBoss) {
      // Sweeping horizon-breach chord
      playTone(ac, { type: 'sine', freqStart: 130.81, freqEnd: 130.81, duration: 0.9, gain: 0.09, attack: 0.04 });
      playTone(ac, { type: 'triangle', freqStart: 261.63, duration: 0.75, delay: 0.05, gain: 0.065, attack: 0.03 });
      playTone(ac, { type: 'sine', freqStart: 329.63, duration: 0.75, delay: 0.14, gain: 0.065, attack: 0.03 });
      playTone(ac, { type: 'sine', freqStart: 392.0, duration: 0.85, delay: 0.24, gain: 0.07, attack: 0.03 });
      playTone(ac, { type: 'sine', freqStart: 523.25, freqEnd: 659.25, duration: 0.95, delay: 0.34, gain: 0.065, attack: 0.04 });
      vibrate([25, 35, 35, 35, 65]);
      return;
    }
    playTone(ac, { type: 'triangle', freqStart: 392, duration: 0.16, gain: 0.065, attack: 0.008 });
    playTone(ac, { type: 'sine', freqStart: 493.88, duration: 0.2, delay: 0.065, gain: 0.065, attack: 0.008 });
    playTone(ac, { type: 'sine', freqStart: 587.33, duration: 0.28, delay: 0.13, gain: 0.065, attack: 0.008 });
    vibrate(14);
  },

  tie(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 280, freqEnd: 250, duration: 0.13, gain: 0.06 });
    playTone(ac, { type: 'sine', freqStart: 250, freqEnd: 245, duration: 0.15, delay: 0.09, gain: 0.045 });
  },

  pushThrough(damage: number): void {
    const ac = getAudioContext();
    if (!ac) return;
    if (damage <= 0) {
      playTone(ac, { type: 'sine', freqStart: 330, freqEnd: 620, duration: 0.22, gain: 0.065, attack: 0.015 });
      playTone(ac, { type: 'triangle', freqStart: 660, freqEnd: 880, duration: 0.18, delay: 0.06, gain: 0.04 });
      vibrate(15);
      return;
    }
    this.breach(damage);
    playTone(ac, { type: 'sine', freqStart: 280, freqEnd: 460, duration: 0.2, delay: 0.12, gain: 0.05 });
  },

  breach(damage = 1): void {
    const ac = getAudioContext();
    if (!ac) return;
    const mult = damage > 1 ? 1.25 : 1;
    playTone(ac, { type: 'sawtooth', freqStart: 155, freqEnd: 52, duration: 0.28, gain: 0.08 * mult, attack: 0.005 });
    playTone(ac, { type: 'square', freqStart: 110, freqEnd: 42, duration: 0.22, delay: 0.03, gain: 0.05 * mult, attack: 0.004 });
    // Brief metallic impact burst
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, ac.currentTime);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.08 * mult, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.18);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + 0.2);
    vibrate(damage > 1 ? [35, 30, 55] : [28]);
  },

  shieldBlock(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 880, freqEnd: 1174.66, duration: 0.24, gain: 0.075, attack: 0.005 });
    playTone(ac, { type: 'triangle', freqStart: 587.33, freqEnd: 880, duration: 0.28, delay: 0.04, gain: 0.055 });
    vibrate([12, 20, 12]);
  },

  bleed(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sawtooth', freqStart: 190, freqEnd: 115, duration: 0.16, gain: 0.05, attack: 0.005 });
    vibrate(16);
  },

  monolith(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 220, duration: 0.65, gain: 0.08, attack: 0.015 });
    playTone(ac, { type: 'triangle', freqStart: 329.63, duration: 0.6, delay: 0.08, gain: 0.06, attack: 0.02 });
    playTone(ac, { type: 'sine', freqStart: 440, duration: 0.72, delay: 0.18, gain: 0.055, attack: 0.02 });
    vibrate([12, 24, 18]);
  },

  ruin(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 440, duration: 0.2, gain: 0.06 });
    playTone(ac, { type: 'sine', freqStart: 554.37, duration: 0.24, delay: 0.08, gain: 0.06 });
    playTone(ac, { type: 'sine', freqStart: 659.25, duration: 0.36, delay: 0.16, gain: 0.065 });
    vibrate(14);
  },

  outpostDock(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 349.23, duration: 0.25, gain: 0.065, attack: 0.02 });
    playTone(ac, { type: 'sine', freqStart: 440, duration: 0.32, delay: 0.1, gain: 0.065, attack: 0.02 });
    playTone(ac, { type: 'triangle', freqStart: 523.25, duration: 0.42, delay: 0.2, gain: 0.055, attack: 0.02 });
    vibrate(15);
  },

  outpostStatic(): void {
    const ac = getAudioContext();
    if (!ac) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.linearRampToValueAtTime(1150, now + 0.34);
    bp.Q.setValueAtTime(2.6, now);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.015);
    g.gain.setValueAtTime(0.065, now + 0.14);
    g.gain.linearRampToValueAtTime(0.085, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(bp);
    bp.connect(g);
    g.connect(ac.destination);
    src.start(now);
    src.stop(now + 0.4);
    // Crisp squelch tail click
    playTone(ac, { type: 'square', freqStart: 980, freqEnd: 420, duration: 0.03, delay: 0.35, gain: 0.03, attack: 0.002 });
  },

  jammer(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sawtooth', freqStart: 620, freqEnd: 130, duration: 0.28, gain: 0.055, attack: 0.008 });
    playTone(ac, { type: 'sine', freqStart: 920, freqEnd: 220, duration: 0.24, delay: 0.04, gain: 0.045 });
    vibrate(18);
  },

  loot(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sine', freqStart: 523.25, freqEnd: 783.99, duration: 0.12, gain: 0.05, attack: 0.005 });
  },

  salvage(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'triangle', freqStart: 640, freqEnd: 480, duration: 0.09, gain: 0.045, attack: 0.004 });
    playTone(ac, { type: 'sine', freqStart: 780, duration: 0.1, delay: 0.05, gain: 0.04, attack: 0.004 });
  },

  defeat(): void {
    const ac = getAudioContext();
    if (!ac) return;
    playTone(ac, { type: 'sawtooth', freqStart: 220, freqEnd: 146.83, duration: 0.36, gain: 0.065, attack: 0.01 });
    playTone(ac, { type: 'sine', freqStart: 146.83, freqEnd: 73.42, duration: 0.65, delay: 0.24, gain: 0.075, attack: 0.02 });
    vibrate([45, 40, 80]);
  },
};
