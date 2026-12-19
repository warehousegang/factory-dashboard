import { BALL_R, CUP_R } from "@/lib/golf/physics";
import type { Hole, Rect, Vec } from "@/lib/golf/types";

export type View = {
  ball: Vec;
  ballScale: number;
  aim: { angle: number; power: number } | null;
  hint: boolean;
  reducedMotion: boolean;
};
type Ctx = CanvasRenderingContext2D;
const RAIL_W = 12;
const LAYER_SCALE = 2; // cached layer resolution, sharp on retina screens
const TAU = Math.PI * 2;
type Part = "all" | "base" | "top";
const layers: Record<Part, WeakMap<Hole, HTMLCanvasElement>> = { all: new WeakMap(), base: new WeakMap(), top: new WeakMap() };
/** Small seeded hash: the same n always gives the same number in [0, 1). */
function hash(n: number): number {
  let x = Math.imul(n + 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function disc(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

/** A translucent panel with a faint white border (hole sign, hint). */
function panel(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function grass(ctx: Ctx, W: number, H: number) {
  ctx.fillStyle = "#2f9e44";
  ctx.fillRect(0, 0, W, H);
  // Diagonal mowing bands, 36 units wide.
  for (let u = 0, i = 0; u < W + H; u += 36, i++) {
    ctx.fillStyle = i % 2 ? "#34a94b" : "#2c9540";
    ctx.beginPath();
    ctx.moveTo(u, 0);
    ctx.lineTo(u + 36, 0);
    ctx.lineTo(u + 36 - H, H);
    ctx.lineTo(u - H, H);
    ctx.closePath();
    ctx.fill();
  }
  // Fine speckle: 600 one-unit dots, lighter or darker.
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = hash(i * 3 + 2) < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(hash(i * 3) * W, hash(i * 3 + 1) * H, 1, 1);
  }
  // Soft inner vignette.
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) / 2);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function tee(ctx: Ctx, t: Vec) {
  roundRect(ctx, t.x - 22, t.y - 14, 44, 28, 6);
  ctx.fillStyle = "#1e6b30";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.08)"; // faint 4-unit grid
  for (let x = t.x - 22; x < t.x + 22; x += 4) ctx.fillRect(x, t.y - 14, 0.5, 28);
  for (let y = t.y - 14; y < t.y + 14; y += 4) ctx.fillRect(t.x - 22, y, 44, 0.5);
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  for (const dx of [-17, 17]) {
    disc(ctx, t.x + dx, t.y, 2);
    ctx.fill();
  }
}

function cup(ctx: Ctx, c: Vec) {
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, CUP_R);
  g.addColorStop(0, "#000000");
  g.addColorStop(1, "#2b2b2b");
  ctx.fillStyle = g;
  disc(ctx, c.x, c.y, CUP_R);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1;
  disc(ctx, c.x, c.y, CUP_R + 0.5);
  ctx.stroke();
  // Crescent shadow on the inside top edge.
  ctx.save();
  disc(ctx, c.x, c.y, CUP_R);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(c.x - CUP_R - 2, c.y - CUP_R - 2, CUP_R * 2 + 4, CUP_R * 2 + 4);
  ctx.arc(c.x, c.y + 2.5, CUP_R - 0.5, 0, TAU);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fill("evenodd");
  ctx.restore();
}

function rail(ctx: Ctx, a: Vec, b: Vec) {
  // Unit normal toward the light (up, then left): the highlight sits on the lit side of any rail.
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const flip = (b.x - a.x) / len > 0 || ((b.x - a.x) === 0 && -(b.y - a.y) / len > 0) ? -1 : 1;
  const nx = (-(b.y - a.y) / len) * flip;
  const ny = ((b.x - a.x) / len) * flip;
  const line = (color: string, w: number, off = 0) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x - nx * off, a.y - ny * off);
    ctx.lineTo(b.x - nx * off, b.y - ny * off);
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = "round";
  // Drop shadow with the dark edge, then the body and a top highlight.
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 4;
  line("#4a2c14", RAIL_W);
  ctx.shadowColor = "transparent";
  line("#7a4b26", RAIL_W - 2);
  line("#b07a46", 2, -RAIL_W / 2 + 2.5);
  ctx.restore();
}

/** A soft bunker: shaded top-left edge, sand grains and a light rim. */
function sand(ctx: Ctx, r: Rect, k: number) {
  roundRect(ctx, r.x, r.y, r.w, r.h, 18);
  ctx.fillStyle = "#e9d8a6";
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Inner shadow: everything inside the bunker except a copy shifted down-right.
  ctx.beginPath();
  ctx.rect(r.x - 10, r.y - 10, r.w + 20, r.h + 20);
  ctx.moveTo(r.x + 5 + 18, r.y + 5);
  ctx.arcTo(r.x + 5 + r.w, r.y + 5, r.x + 5 + r.w, r.y + 5 + r.h, 18);
  ctx.arcTo(r.x + 5 + r.w, r.y + 5 + r.h, r.x + 5, r.y + 5 + r.h, 18);
  ctx.arcTo(r.x + 5, r.y + 5 + r.h, r.x + 5, r.y + 5, 18);
  ctx.arcTo(r.x + 5, r.y + 5, r.x + 5 + r.w, r.y + 5, 18);
  ctx.closePath();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fill("evenodd");
  const grains = Math.round(((r.w * r.h) / 10000) * 120);
  for (let i = 0; i < grains; i++) {
    const n = 5000 + k * 100003 + i * 3;
    ctx.fillStyle = hash(n + 2) < 0.5 ? "#d4b483" : "#f3e6c0";
    ctx.fillRect(r.x + hash(n) * r.w, r.y + hash(n + 1) * r.h, 1, 1);
  }
  ctx.restore();
  roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 17);
  ctx.strokeStyle = "#f6ecd0";
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** A pond with a foam edge and 3 to 5 ripple lines drifting sideways (period 3 s). */
function water(ctx: Ctx, r: Rect, k: number, timeMs: number) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, "#4dabf7");
  g.addColorStop(1, "#1c7ed6");
  ctx.fillStyle = g;
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  const n = 3 + Math.floor(hash(k * 17 + 9000) * 3);
  const len = Math.min(40, r.w / 3);
  for (let i = 0; i < n; i++) {
    const phase = (timeMs / 3000 + hash(k * 17 + i + 9100)) % 1;
    const x = r.x - len + phase * (r.w + len);
    const y = r.y + ((i + 0.5) / n) * r.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 2, x + len, y);
    ctx.stroke();
  }
  ctx.restore();
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function staticLayer(h: Hole, part: Part = "all"): HTMLCanvasElement {
  const cached = layers[part].get(h);
  if (cached) return cached;
  const layer = document.createElement("canvas");
  layer.width = h.width * LAYER_SCALE;
  layer.height = h.height * LAYER_SCALE;
  const ctx = layer.getContext("2d") as Ctx;
  ctx.scale(LAYER_SCALE, LAYER_SCALE);
  const { width: W, height: H } = h;
  if (part !== "top") {
    grass(ctx, W, H);
    h.sand?.forEach((r, k) => sand(ctx, r, k));
  }
  if (part === "base") {
    layers.base.set(h, layer);
    return layer;
  }
  tee(ctx, h.tee);
  cup(ctx, h.cup);
  const corners = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
  corners.forEach((p, i) => rail(ctx, p, corners[(i + 1) % 4]));
  for (const w of h.walls) rail(ctx, w.a, w.b);
  // Hole sign: top-left, unless the cup and flag sit there; then top-right.
  const signX = h.cup.x < 16 + 128 + 30 && h.cup.y < 16 + 28 + 60 ? W - 16 - 128 : 16;
  panel(ctx, signX, 16, 128, 28, 6, "rgba(0,0,0,0.45)");
  ctx.fillStyle = "#fff";
  ctx.font = "600 13px ui-monospace, monospace";
  ctx.fillText(`HOLE ${h.number} · PAR ${h.par}`, signX + 10, 35);
  layers[part].set(h, layer);
  return layer;
}

function flag(ctx: Ctx, h: Hole, timeMs: number, still: boolean) {
  const { x, y } = h.cup;
  const pole = Math.max(16, Math.min(44, y - 22));
  ctx.lineWidth = 2;
  for (const [color, dx, dy] of [["rgba(0,0,0,0.25)", 3, 2], ["#ffffff", 0, 0]] as const) {
    ctx.strokeStyle = color; // the pole's shadow on the grass, then the pole
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y - pole * (dy ? 0 : 1) + dy);
    ctx.stroke();
  }
  const wave = still ? 0 : 3 * Math.sin(timeMs / 400);
  ctx.fillStyle = "#fa5252";
  ctx.beginPath();
  ctx.moveTo(x, y - pole);
  ctx.lineTo(x + 22, y - pole + 7 + wave);
  ctx.lineTo(x, y - pole + 14);
  ctx.closePath();
  ctx.fill();
}

function aimLine(ctx: Ctx, from: Vec, aim: { angle: number; power: number }) {
  const len = 30 + aim.power * 110;
  const rad = (aim.angle * Math.PI) / 180;
  const color = aim.power < 0.45 ? "#ffffff" : aim.power < 0.8 ? "#ffd43b" : "#ff6b6b";
  const tip = { x: from.x + Math.cos(rad) * len, y: from.y + Math.sin(rad) * len };
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  [[0, 9], [2.5, 7], [-2.5, 7]].forEach(([da, d], i) => {
    ctx[i ? "lineTo" : "moveTo"](tip.x + Math.cos(rad + da) * d, tip.y + Math.sin(rad + da) * d);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function ball(ctx: Ctx, p: Vec, scale: number) {
  const r = BALL_R * scale;
  ctx.fillStyle = `rgba(0,0,0,${0.3 * scale})`;
  disc(ctx, p.x + 2, p.y + 3, r);
  ctx.fill();
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#c4cad0");
  ctx.fillStyle = g;
  disc(ctx, p.x, p.y, r);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  disc(ctx, p.x - r * 0.35, p.y - r * 0.35, r * 0.25);
  ctx.fill();
}

/** Draws one whole frame: the cached static layer, then the flag, hint, aim line and ball. */
export function drawScene(ctx: Ctx, hole: Hole, view: View, timeMs: number): void {
  if (hole.water?.length) {
    // Water sits between the grass/sand and the tee, rails and cup, so the layer is split in two.
    ctx.drawImage(staticLayer(hole, "base"), 0, 0, hole.width, hole.height);
    hole.water.forEach((r, k) => water(ctx, r, k, view.reducedMotion ? 0 : timeMs));
    ctx.drawImage(staticLayer(hole, "top"), 0, 0, hole.width, hole.height);
  } else {
    ctx.drawImage(staticLayer(hole), 0, 0, hole.width, hole.height);
  }
  flag(ctx, hole, timeMs, view.reducedMotion);
  if (view.aim) aimLine(ctx, view.ball, view.aim);
  if (view.hint) {
    // Above the ball when there is room, otherwise below it.
    const top = view.ball.y - 74 >= 20 ? view.ball.y - 74 : view.ball.y + 20;
    panel(ctx, hole.width / 2 - 120, top, 240, 40, 8, "rgba(0,0,0,0.55)");
    ctx.fillStyle = "#fff";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Press, pull back like a slingshot,", hole.width / 2, top + 17);
    ctx.fillText("then let go", hole.width / 2, top + 34);
    ctx.textAlign = "start";
  }
  if (view.ballScale > 0) ball(ctx, view.ball, view.ballScale);
}
