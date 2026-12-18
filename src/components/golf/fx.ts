import type { Vec } from "@/lib/golf/types";
import { scoreName } from "./game";

export const MAX_PARTICLES = 300;
export const SHAKE_MS = 180;
export const BANNER_HOLD_MS = 1400;
export const BANNER_FADE_MS = 400;
const MAX_SHAKE = 4;
const FAST = 900; // speed that counts as a full-power hit
const CONFETTI_N = 80;
const CONFETTI_COLORS = ["#ff6b6b", "#ffd43b", "#51cf66", "#4dabf7", "#da77f2"];
const SPARK_COLORS = ["#c8955a", "#a8743a", "#e6c9a0", "#ffffff"];

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; gravity: number };

type Ctx = CanvasRenderingContext2D;

export function createFx(seed: number) {
  // mulberry32: small seeded generator, so the same seed always gives the same particles.
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const list: Particle[] = [];
  let shakeAmp = 0;
  let shakeAngle = 0;
  let shakeAge = SHAKE_MS;

  const add = (p: Particle) => {
    if (list.length < MAX_PARTICLES) list.push(p);
  };

  return {
    spark(pos: Vec, speed: number) {
      const k = Math.max(0, Math.min(1, speed / FAST));
      const n = Math.round(6 + 8 * k);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const v = 40 + rnd() * 140 * (0.4 + k);
        const max = 250 + rnd() * 250;
        add({ x: pos.x, y: pos.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, color: SPARK_COLORS[Math.floor(rnd() * SPARK_COLORS.length)], size: 1 + rnd() * 1.5, gravity: 200 });
      }
      const amp = MAX_SHAKE * k;
      if (amp >= shakeAmp * (1 - shakeAge / SHAKE_MS)) {
        shakeAmp = amp;
        shakeAngle = rnd() * Math.PI * 2;
        shakeAge = 0;
      }
    },
    confetti(pos: Vec) {
      for (let i = 0; i < CONFETTI_N; i++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.3;
        const v = 120 + rnd() * 220;
        const max = 1500 + rnd() * 100;
        add({ x: pos.x, y: pos.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], size: 6 + rnd() * 4, gravity: 600 });
      }
    },
    update(dtMs: number) {
      const dt = dtMs / 1000;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dtMs;
        if (p.life <= 0) {
          list.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      shakeAge = Math.min(SHAKE_MS, shakeAge + dtMs);
    },
    draw(ctx: Ctx) {
      ctx.save();
      for (const p of list) {
        // Full colour for most of its life, fading only at the end; pieces flutter as they fall.
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max / 0.35));
        ctx.fillStyle = p.color;
        const w = p.size * (0.35 + 0.65 * Math.abs(Math.cos(p.life / 90 + p.max)));
        ctx.fillRect(p.x - w / 2, p.y - p.size / 2, w, p.size);
      }
      ctx.restore();
    },
    shakeOffset(): Vec {
      const m = shakeAmp * Math.max(0, 1 - shakeAge / SHAKE_MS);
      return m === 0 ? { x: 0, y: 0 } : { x: Math.cos(shakeAngle) * m, y: Math.sin(shakeAngle) * m };
    },
    count: () => list.length,
    particles: (): readonly Particle[] => list,
  };
}

/** A fading trail: the older the point, the smaller and fainter. White at 35% opacity down to 0. */
export function drawTrail(ctx: Ctx, points: Vec[], radius: number): void {
  const n = points.length;
  ctx.save();
  points.forEach((p, i) => {
    const k = (i + 1) / (n + 1);
    ctx.globalAlpha = 0.35 * k;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * k, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

/** Banner wording and colour for a finished hole. Names come from scoreName, shouted. */
export function bannerFor(strokes: number, par: number): { text: string; color: string } {
  const d = strokes - par;
  let text = scoreName(strokes, par).toUpperCase();
  if (strokes !== 1 && d === -2) text = "EAGLE!";
  else if (strokes !== 1 && d <= -3) text = "ALBATROSS!";
  else if (d === -1 && strokes !== 1) text = "BIRDIE!";
  const color = strokes === 1 || d < 0 ? "#ffd43b" : d === 0 ? "#ffffff" : "#ced4da";
  return { text, color };
}

/** Scale in from 0.6 to 1 with an overshoot, then hold; undefined-free math for any age. */
export function bannerScale(ageMs: number): number {
  const t = Math.max(0, Math.min(1, ageMs / 300));
  const c = 2.2;
  return 0.6 + 0.4 * (1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2));
}

export function bannerAlpha(ageMs: number, reduced: boolean): number {
  if (ageMs < 0) return 0;
  if (reduced) return ageMs < BANNER_HOLD_MS ? 1 : 0;
  return Math.max(0, Math.min(1, 1 - (ageMs - BANNER_HOLD_MS) / BANNER_FADE_MS));
}

export function drawBanner(ctx: Ctx, w: number, h: number, b: { text: string; color: string }, ageMs: number, reduced: boolean): void {
  const alpha = bannerAlpha(ageMs, reduced);
  if (alpha <= 0) return;
  const sc = reduced ? 1 : bannerScale(ageMs);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w / 2, h / 2);
  ctx.scale(sc, sc);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(-w / 2, -42, w, 84);
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.strokeText(b.text, 0, 2, w - 20);
  ctx.fillStyle = b.color;
  ctx.fillText(b.text, 0, 2, w - 20);
  ctx.restore();
}
