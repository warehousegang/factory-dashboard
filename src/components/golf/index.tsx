"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { BALL_R, CUP_R, simulateShot } from "@/lib/golf/physics";
import type { Hole, Vec } from "@/lib/golf/types";
import { initialState, reduce, statusText } from "./game";
import styles from "./golf.module.css";

const PATH_HZ = 120;
const DROP_MS = 220;
const PULL_PX = 120; // drag distance (hole units) for full power
const GRAB_PX = 44;

type Anim = { pos: Vec; scale: number };

export function GolfGame({ course }: { course: Hole[] }) {
  const [state, dispatch] = useReducer(reduce, course, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<Anim | null>(null);
  const rafRef = useRef(0);
  const dragRef = useRef(false);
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
    const css = getComputedStyle(canvas);
    const c = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, h.width, h.height);
    ctx.fillStyle = c("--surface", "#0d1a3a");
    ctx.fillRect(0, 0, h.width, h.height);
    ctx.fillStyle = c("--tee", "rgba(255,255,255,0.18)");
    ctx.beginPath();
    ctx.arc(h.tee.x, h.tee.y, BALL_R + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c("--bg", "#070b16");
    ctx.beginPath();
    ctx.arc(h.cup.x, h.cup.y, CUP_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c("--accent-2", "#7ef0c8");
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = c("--accent", "#4f86f7");
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (const w of h.walls) {
      ctx.beginPath();
      ctx.moveTo(w.a.x, w.a.y);
      ctx.lineTo(w.b.x, w.b.y);
      ctx.stroke();
    }
    const anim = animRef.current;
    const pos = anim ? anim.pos : s.ball;
    const scale = anim ? anim.scale : s.sunk ? 0 : 1;
    if (!anim && s.phase === "aiming") {
      const len = 30 + s.power * 90;
      const rad = (s.angle * Math.PI) / 180;
      ctx.strokeStyle = c("--text", "#e8ecf5");
      ctx.lineWidth = 2 + s.power * 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x + Math.cos(rad) * len, pos.y + Math.sin(rad) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (scale > 0) {
      ctx.fillStyle = c("--text", "#e8ecf5");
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
      const t = now - t0;
      const f = Math.min(t, travel) / 1000 * PATH_HZ;
      const i = Math.min(Math.floor(f), result.path.length - 2);
      const a = result.path[i];
      const b = result.path[i + 1];
      const k = f - i;
      const pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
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
    const b = stateRef.current.ball;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    dispatch({
      type: "aim",
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      power: Math.hypot(dx, dy) / PULL_PX,
    });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.rolling || s.phase !== "aiming") return;
    const p = toHole(e);
    if (Math.hypot(p.x - s.ball.x, p.y - s.ball.y) > GRAB_PX) return;
    dragRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    canvasRef.current?.focus();
    aimFrom(p);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) aimFrom(toHole(e));
  };
  const onPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = false;
    if (stateRef.current.power > 0.05) shoot();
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
      const [da, dp] = keys[e.key];
      dispatch({ type: "aim", angle: s.angle + da, power: Math.round((s.power + dp) * 100) / 100 });
    }
  };

  const over = !state.rolling && state.phase !== "aiming";
  return (
    <div className={styles.game}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        width={hole.width}
        height={hole.height}
        tabIndex={0}
        aria-label={`Mini golf hole ${hole.number}, ${hole.name}. Drag back from the ball to aim, or use arrow keys to aim and space to shoot.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      />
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
