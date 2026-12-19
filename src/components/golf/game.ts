import type { Hole, ShotResult, Vec } from "@/lib/golf/types";

export const MAX_STROKES = 10;

export type Phase = "aiming" | "holed" | "pickedup" | "finished";
export type GameState = {
  course: Hole[];
  holeIndex: number;
  stroke: number;
  ball: Vec;
  angle: number;
  power: number;
  rolling: boolean;
  phase: Phase;
  /** True when the hole ended because the ball dropped (not picked up). */
  sunk: boolean;
  /** Strokes per hole, by hole index; null for a hole not finished yet. A replay overwrites. */
  scores: (number | null)[];
};
export type Action =
  | { type: "aim"; angle: number; power: number }
  | { type: "shoot"; result: ShotResult }
  | { type: "settle" }
  | { type: "next" }
  | { type: "restart" }
  | { type: "goto"; holeIndex: number };

export function initialState(
  course: Hole[],
  holeIndex = 0,
  scores: (number | null)[] = course.map(() => null),
): GameState {
  return {
    course,
    holeIndex,
    stroke: 0,
    ball: { ...course[holeIndex].tee },
    angle: 270,
    power: 0.5,
    rolling: false,
    phase: "aiming",
    sunk: false,
    scores,
  };
}

export function scoreName(strokes: number, par: number): string {
  if (strokes === 1) return "Hole in one!";
  const d = strokes - par;
  if (d === -1) return "Birdie";
  if (d === 0) return "Par";
  if (d === 1) return "Bogey";
  if (d === 2) return "Double bogey";
  return d < 0 ? `${d}` : `+${d}`;
}

export function reduce(s: GameState, a: Action): GameState {
  switch (a.type) {
    case "aim":
      if (s.rolling || s.phase !== "aiming") return s;
      return { ...s, angle: ((a.angle % 360) + 360) % 360, power: Math.min(1, Math.max(0, a.power)) };
    case "shoot": {
      if (s.rolling || s.phase !== "aiming") return s;
      const stroke = s.stroke + 1;
      const sunk = a.result.sunk;
      const ended = sunk || stroke >= MAX_STROKES;
      const scores = ended ? s.scores.map((v, i) => (i === s.holeIndex ? stroke : v)) : s.scores;
      // The round is over only when every hole has a score, however the player moved between holes.
      const allDone = scores.every((v) => v !== null);
      const phase: Phase = !ended ? "aiming" : allDone ? "finished" : sunk ? "holed" : "pickedup";
      return { ...s, stroke, ball: { ...a.result.end }, rolling: true, phase, sunk, scores };
    }
    case "settle":
      return s.rolling ? { ...s, rolling: false } : s;
    case "next":
      if (s.rolling || (s.phase !== "holed" && s.phase !== "pickedup")) return s;
      // The next hole without a score, counting on from this one and wrapping around.
      for (let k = 1; k <= s.course.length; k++) {
        const i = (s.holeIndex + k) % s.course.length;
        if (s.scores[i] === null) return initialState(s.course, i, s.scores);
      }
      return s;
    case "restart":
      return initialState(s.course);
    case "goto":
      // Jump to any hole from its tee. Ignored mid-roll or for a hole that doesn't exist.
      if (s.rolling || !Number.isInteger(a.holeIndex) || a.holeIndex < 0 || a.holeIndex >= s.course.length) return s;
      return initialState(s.course, a.holeIndex, s.scores);
  }
}

export const TITLE_CARD_MS = 1400;
const TITLE_FADE_IN_MS = 200;
const TITLE_FADE_OUT_MS = 300;

/** Title card opacity, 0 to 1: fade in 200 ms, hold, fade out over the last 300 ms, then 0. */
export function titleCardAlpha(msSinceHoleStart: number): number {
  const t = msSinceHoleStart;
  if (!(t > 0) || t >= TITLE_CARD_MS) return 0;
  if (t < TITLE_FADE_IN_MS) return t / TITLE_FADE_IN_MS;
  if (t > TITLE_CARD_MS - TITLE_FADE_OUT_MS) return (TITLE_CARD_MS - t) / TITLE_FADE_OUT_MS;
  return 1;
}

/** Label of the on-green pill: "Next hole →" before the last hole, "See scorecard" after it. */
export function nextPillLabel(last: boolean): string {
  return last ? "See scorecard" : "Next hole →";
}

/** Whether a hole's picker button shows the ✓ tick: it has a recorded score. */
export function holeFinished(scores: (number | null)[], i: number): boolean {
  return scores[i] != null;
}

/** A tap or key press dismisses the title card: returns the new card start (always null). */
export function dismissCard(): null {
  return null;
}

/** Title card start after an input event: a pointerdown or keydown clears it, anything else leaves it. */
export function cardAfterInput(cardStart: number | null, eventType: string): number | null {
  return eventType === "pointerdown" || eventType === "keydown" ? dismissCard() : cardStart;
}

/** How long after a hole ends the on-green pill appears: once a holed banner starts fading, at once otherwise. */
export function pillDelayMs(sunk: boolean, bannerHoldMs: number): number {
  return sunk ? bannerHoldMs : 0;
}

export function statusText(s: GameState): string {
  const hole = s.course[s.holeIndex];
  const line = `Hole ${hole.number} · Par ${hole.par} · Stroke ${s.stroke}`;
  if (s.rolling || s.phase === "aiming") return line;
  const result = s.sunk
    ? `Holed in ${s.stroke}. ${scoreName(s.stroke, hole.par)}`
    : `Picked up after ${s.stroke} strokes.`;
  if (s.phase !== "finished") return result;
  const total = s.scores.reduce<number>((x, y) => x + (y ?? 0), 0);
  const par = s.course.reduce((x, h) => x + h.par, 0);
  return `${result} Course complete: ${total} strokes, par ${par}.`;
}
