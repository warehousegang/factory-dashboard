/** Tiny Web Audio sound effects. No files, no libraries. Silent until the player turns sound on. */

const MASTER = 0.35;

export type Sound = {
  readonly enabled: boolean;
  setEnabled(on: boolean): void;
  putt(power: number): void;
  clack(speed: number): void;
  cup(): void;
  cheer(): void;
};

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export function createSound(makeContext: () => AudioContext | null): Sound {
  let on = false;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let tried = false;

  /** The context, created on the first sound after sound is turned on. Null means stay silent. */
  const audio = (): AudioContext | null => {
    if (!on) return null;
    if (!tried) {
      tried = true;
      try {
        ctx = makeContext();
        if (ctx) {
          master = ctx.createGain();
          master.gain.value = MASTER;
          master.connect(ctx.destination);
        }
      } catch {
        ctx = null;
        master = null;
      }
    }
    if (ctx && ctx.state === "suspended") void ctx.resume?.();
    return ctx && master ? ctx : null;
  };

  /** One tone with a fast decay. `end` frequency makes it glide. */
  const tone = (c: AudioContext, type: OscillatorType, freq: number, at: number, dur: number, vol: number, end = freq) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (end !== freq) {
      osc.frequency.setValueAtTime(freq, at);
      osc.frequency.exponentialRampToValueAtTime(end, at + 0.06);
    }
    g.gain.value = vol;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(g);
    g.connect(master as GainNode);
    osc.start(at);
    osc.stop(at + dur);
  };

  /** A short burst of low-passed noise. */
  const noise = (c: AudioContext, at: number, dur: number, vol: number, cutoff: number) => {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const g = c.createGain();
    src.buffer = buf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.value = vol;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master as GainNode);
    src.start(at);
  };

  const play = (fn: (c: AudioContext, t: number) => void) => {
    const c = audio();
    if (!c) return;
    try {
      fn(c, c.currentTime);
    } catch {
      // a broken audio stack must never break the game
    }
  };

  return {
    get enabled() {
      return on;
    },
    setEnabled(v) {
      on = v;
    },
    putt(power) {
      const p = clamp01(power);
      play((c, t) => {
        noise(c, t, 0.04, 0.2 + 0.8 * p, 2500);
        tone(c, "sine", 180, t, 0.12, 0.2 + 0.8 * p);
      });
    },
    clack(speed) {
      const v = clamp01(speed);
      play((c, t) => {
        tone(c, "triangle", 320, t, 0.1, 0.15 + 0.85 * v, 220);
        noise(c, t, 0.03, 0.1 + 0.4 * v, 4000);
      });
    },
    cup() {
      play((c, t) => [880, 660, 520].forEach((f, i) => tone(c, "sine", f, t + i * 0.05, 0.12, 0.6)));
    },
    cheer() {
      play((c, t) => {
        tone(c, "sine", 1046.5, t, 0.18, 0.6); // C6
        tone(c, "sine", 1568, t + 0.12, 0.25, 0.6); // G6
      });
    },
  };
}
