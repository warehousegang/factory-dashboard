"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { BALL_R, CUP_R, simulateShot } from "@/lib/golf/physics";
import type { Hole, Vec } from "@/lib/golf/types";
import { initialState, reduce, statusText } from "./game";
import styles from "./golf.module.css";

const PATH_HZ = 120;
const DROP_MS = 220;
const PULL_PX = 120; // drag distance (hole units) for full power
const MIN_PULL = 8; // a shorter pull is a tap, not a shot

/** Slingshot aim: pull back from where you pressed and the ball goes the other way.
 * Returns null for a pull shorter than MIN_PULL, so a tap never takes a shot. */
export function pullToShot(start: Vec, current: Vec): { angle: number; power: number } | null {
  const dx = start.x - current.x;
  const dy = start.y - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist < MIN_PULL) return null;
  return { angle: (Math.atan2(dy, dx) * 180) / Math.PI, power: Math.min(1, dist / PULL_PX) };
}

/** The ball's position at fractional path index f, clamped to the path's ends.
 * Never throws: a negative or too-large f gives the first or last point. */
export function pathPosition(path: Vec[], f: number): Vec {
  if (path.length === 0) return { x: 0, y: 0 };
  if (path.length === 1 || !(f > 0)) return { ...path[0] };
  const last = path.length - 1;
  if (f >= last) return { ...path[last] };
  const i = Math.floor(f);
  const k = f - i;
  return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k };
}

type Anim = { pos: Vec; scale: number };

export function GolfGame({ course }: { course: Hole[] }) {
  const [state, dispatch] = useReducer(reduce, course, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<Anim | null>(null);
  const rafRef = useRef(0);
  const dragRef = useRef(false);
  const pulledRef = useRef(false);
  const keyAimRef = useRef(false); // aiming with the keyboard: always show the aim line
  const startRef = useRef<Vec>({ x: 0, y: 0 });
  const hole = course[state.holeIndex];

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const s = stateRef.current;
    const h = s.course[s.holeIndex];
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== h.width * dpr) {
      canvas.width = h.width * dpr;
      canvas.height = h.height * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = h.width;
    const H = h.height;
    const RAIL = 10;
    // Fairway: mown grass stripes.
    for (let y = 0, i = 0; y < H; y += 40, i++) {
      ctx.fillStyle = i % 2 ? "#2f9e44" : "#37b24d";
      ctx.fillRect(0, y, W, 40);
    }
    // Tee mat.
    ctx.fillStyle = "#1f7a33";
    roundRect(ctx, h.tee.x - 22, h.tee.y - 14, 44, 28, 6);
    ctx.fill();
    // Cup with a white rim, then the flag.
    ctx.fillStyle = "#f1f3f5";
    ctx.beginPath();
    ctx.arc(h.cup.x, h.cup.y, CUP_R + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(h.cup.x, h.cup.y, CUP_R, 0, Math.PI * 2);
    ctx.fill();
    const pole = Math.max(16, Math.min(44, h.cup.y - RAIL * 2 - 2));
    ctx.strokeStyle = "#f8f9fa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(h.cup.x, h.cup.y);
    ctx.lineTo(h.cup.x, h.cup.y - pole);
    ctx.stroke();
    ctx.fillStyle = "#fa5252";
    ctx.beginPath();
    ctx.moveTo(h.cup.x, h.cup.y - pole);
    ctx.lineTo(h.cup.x + 22, h.cup.y - pole + 7);
    ctx.lineTo(h.cup.x, h.cup.y - pole + 14);
    ctx.closePath();
    ctx.fill();
    // Wooden rails: the course edge and every inner wall.
    ctx.lineCap = "round";
    const rail = (a: Vec, b: Vec, w: number) => {
      ctx.strokeStyle = "#6b4423";
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = "#a0703f";
      ctx.lineWidth = w / 3;
      ctx.stroke();
    };
    rail({ x: 0, y: 0 }, { x: W, y: 0 }, RAIL);
    rail({ x: W, y: 0 }, { x: W, y: H }, RAIL);
    rail({ x: W, y: H }, { x: 0, y: H }, RAIL);
    rail({ x: 0, y: H }, { x: 0, y: 0 }, RAIL);
    for (const w of h.walls) rail(w.a, w.b, 10);
    // Hole sign.
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    // Top-left, unless the cup and flag sit there; then top-right.
    const signX = h.cup.x < 16 + 128 + 30 && h.cup.y < 16 + 28 + 60 ? W - 16 - 128 : 16;
    roundRect(ctx, signX, 16, 128, 28, 6);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "600 13px ui-monospace, monospace";
    ctx.fillText(`HOLE ${h.number} · PAR ${h.par}`, signX + 10, 35);
    const anim = animRef.current;
    const pos = anim ? anim.pos : s.ball;
    const scale = anim ? anim.scale : s.sunk ? 0 : 1;
    if (!anim && s.phase === "aiming" && ((dragRef.current && pulledRef.current) || (!dragRef.current && keyAimRef.current))) {
      // Aim line in the shot direction, coloured by power.
      const len = 30 + s.power * 110;
      const rad = (s.angle * Math.PI) / 180;
      ctx.strokeStyle = s.power < 0.45 ? "#ffffff" : s.power < 0.8 ? "#ffd43b" : "#ff6b6b";
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x + Math.cos(rad) * len, pos.y + Math.sin(rad) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!anim && s.phase === "aiming" && s.stroke === 0 && !dragRef.current) {
      // First-shot hint next to the ball.
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      // Above the ball when there is room, otherwise below it.
      const top = pos.y - 74 >= RAIL * 2 ? pos.y - 74 : pos.y + 20;
      roundRect(ctx, W / 2 - 120, top, 240, 40, 8);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "600 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Press, pull back like a slingshot,", W / 2, top + 17);
      ctx.fillText("then let go", W / 2, top + 34);
      ctx.textAlign = "start";
    }
    if (scale > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.arc(pos.x + 2, pos.y + 3, BALL_R * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, BALL_R * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);

  useEffect(draw, [draw, state]);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const shoot = useCallback(() => {
    const s = stateRef.current;
    if (s.rolling || s.phase !== "aiming" || animRef.current) return;
    const h = s.course[s.holeIndex];
    const result = simulateShot(h, s.ball, { angle: s.angle, power: s.power });
    dispatch({ type: "shoot", result });
    const done = () => {
      animRef.current = null;
      dispatch({ type: "settle" });
    };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || result.path.length < 2) {
      done();
      return;
    }
    const t0 = performance.now();
    const travel = ((result.path.length - 1) / PATH_HZ) * 1000;
    const tick = (now: number) => {
      // A frame's timestamp can be a little earlier than t0 (fast displays), so never go below 0.
      const t = Math.max(0, now - t0);
      const pos = pathPosition(result.path, (Math.min(t, travel) / 1000) * PATH_HZ);
      const drop = result.sunk ? Math.max(0, t - travel) / DROP_MS : 0;
      if (result.sunk && t >= travel) Object.assign(pos, result.end);
      animRef.current = { pos, scale: 1 - Math.min(1, drop) };
      draw();
      if (t < travel + (result.sunk ? DROP_MS : 0)) rafRef.current = requestAnimationFrame(tick);
      else {
        done();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [draw]);

  const toHole = (e: React.PointerEvent): Vec => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * hole.width) / r.width, y: ((e.clientY - r.top) * hole.height) / r.height };
  };
  const aimFrom = (p: Vec) => {
    const shot = pullToShot(startRef.current, p);
    pulledRef.current = shot !== null;
    if (shot) dispatch({ type: "aim", ...shot });
    else draw();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.rolling || s.phase !== "aiming") return;
    startRef.current = toHole(e);
    keyAimRef.current = false;
    dragRef.current = true;
    pulledRef.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    // preventScroll: scrolling mid-pull would shift the pointer and fake a huge pull.
    canvasRef.current?.focus({ preventScroll: true });
    draw();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) aimFrom(toHole(e));
  };
  const onPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = false;
    // Only a real pull shoots; a tap or a pull let back to the start does nothing.
    if (pulledRef.current) shoot();
    else draw();
    pulledRef.current = false;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = stateRef.current;
    if (s.rolling || s.phase !== "aiming") return;
    const keys: Record<string, [number, number]> = {
      ArrowLeft: [-3, 0],
      ArrowRight: [3, 0],
      ArrowUp: [0, 0.05],
      ArrowDown: [0, -0.05],
    };
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      shoot();
    } else if (keys[e.key]) {
      e.preventDefault();
      keyAimRef.current = true;
      const [da, dp] = keys[e.key];
      dispatch({ type: "aim", angle: s.angle + da, power: Math.round((s.power + dp) * 100) / 100 });
    }
  };

  const over = !state.rolling && state.phase !== "aiming";
  return (
    <div className={styles.game}>
      <nav className={styles.holes} aria-label="Holes">
        {course.map((h, i) => (
          <button
            key={h.number}
            type="button"
            className={styles.holeButton}
            aria-label={`Go to hole ${h.number}`}
            aria-current={i === state.holeIndex ? "true" : undefined}
            disabled={state.rolling}
            onClick={() => {
              cancelAnimationFrame(rafRef.current);
              animRef.current = null;
              dispatch({ type: "goto", holeIndex: i });
            }}
          >
            {h.number}
          </button>
        ))}
      </nav>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        width={hole.width}
        height={hole.height}
        tabIndex={0}
        aria-label={`Mini golf hole ${hole.number}, ${hole.name}. Pull back anywhere on the green to aim, or use arrow keys to aim and space to shoot.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onFocus={() => {
          // Focus from Tab (not from a press on the green): show the aim line right away.
          if (!dragRef.current) {
            keyAimRef.current = true;
            draw();
          }
        }}
      />
      <p className={styles.howto}>
        <strong>How to play:</strong> press anywhere on the green and pull back like a slingshot. The further you
        pull, the harder the shot. Let go to putt. Keyboard: ← → to aim, ↑ ↓ for power, Space to shoot.
      </p>
      <p className={styles.status} aria-live="polite">
        {statusText(state)}
      </p>
      {over && state.phase !== "finished" && (
        <button type="button" className={styles.button} onClick={() => dispatch({ type: "next" })}>
          Next hole
        </button>
      )}
      {over && state.phase === "finished" && (
        <button type="button" className={styles.button} onClick={() => dispatch({ type: "restart" })}>
          Play again
        </button>
      )}
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
