import { describe, expect, it, vi } from "vitest";
import { createSound } from "./sound";

function param() {
  return { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
}

function fakeContext() {
  const made = {
    osc: [] as { frequency: ReturnType<typeof param> }[],
    gain: [] as { gain: ReturnType<typeof param> }[],
    filter: 0,
    buffer: 0,
  };
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() });
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    state: "running",
    resume: vi.fn(),
    createOscillator: vi.fn(() => {
      const o = { ...node(), type: "sine", frequency: param() };
      made.osc.push(o);
      return o;
    }),
    createGain: vi.fn(() => {
      const g = { ...node(), gain: param() };
      made.gain.push(g);
      return g;
    }),
    createBiquadFilter: vi.fn(() => {
      made.filter++;
      return { ...node(), type: "lowpass", frequency: param(), Q: param() };
    }),
    createBuffer: vi.fn((_c: number, len: number) => {
      made.buffer++;
      return { getChannelData: () => new Float32Array(len) };
    }),
    createBufferSource: vi.fn(() => ({ ...node(), buffer: null })),
  };
  return { ctx, made };
}

const asCtx = (c: unknown) => c as AudioContext;

describe("sound", () => {
  it("creates nothing while disabled", () => {
    const { ctx } = fakeContext();
    const make = vi.fn(() => asCtx(ctx));
    const s = createSound(make);
    expect(s.enabled).toBe(false);
    s.putt(1);
    s.clack(1);
    s.cup();
    s.cheer();
    expect(make).not.toHaveBeenCalled();
    expect(ctx.createOscillator).not.toHaveBeenCalled();
    expect(ctx.createGain).not.toHaveBeenCalled();
  });

  it("putt creates its nodes, and a harder putt is louder", () => {
    const { ctx, made } = fakeContext();
    const s = createSound(() => asCtx(ctx));
    s.setEnabled(true);
    expect(s.enabled).toBe(true);
    s.putt(0.2);
    expect(made.osc.length).toBeGreaterThan(0);
    expect(made.filter).toBeGreaterThan(0);
    expect(made.buffer).toBeGreaterThan(0);
    const peak = (from: number) => Math.max(...made.gain.slice(from).map((g) => g.gain.value));
    const before = made.gain.length;
    s.putt(0.2);
    const quiet = peak(before);
    const mid = made.gain.length;
    s.putt(1);
    const loud = peak(mid);
    expect(loud).toBeGreaterThan(quiet);
  });

  it("cheer schedules two tones", () => {
    const { ctx, made } = fakeContext();
    const s = createSound(() => asCtx(ctx));
    s.setEnabled(true);
    s.cheer();
    expect(made.osc).toHaveLength(2);
    expect(made.osc.map((o) => o.frequency.value).sort((a, b) => a - b)).toEqual([1046.5, 1568]);
  });

  it("cup plays three tones", () => {
    const { ctx, made } = fakeContext();
    const s = createSound(() => asCtx(ctx));
    s.setEnabled(true);
    s.cup();
    expect(made.osc.map((o) => o.frequency.value)).toEqual([880, 660, 520]);
  });

  it("a makeContext that throws or returns null makes every call a no-op", () => {
    const makers: Array<() => AudioContext | null> = [
      () => {
        throw new Error("no audio");
      },
      () => null,
    ];
    for (const make of makers) {
      const s = createSound(make);
      s.setEnabled(true);
      expect(() => {
        s.putt(1);
        s.clack(1);
        s.cup();
        s.cheer();
      }).not.toThrow();
    }
  });

  it("creates the context only once", () => {
    const { ctx } = fakeContext();
    const make = vi.fn(() => asCtx(ctx));
    const s = createSound(make);
    s.setEnabled(true);
    expect(make).not.toHaveBeenCalled(); // lazy: waits for the first sound
    s.putt(1);
    s.clack(1);
    s.cup();
    expect(make).toHaveBeenCalledTimes(1);
  });
});
