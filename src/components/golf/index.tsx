"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { simulateShot } from "@/lib/golf/physics";
import type { Hole, Vec } from "@/lib/golf/types";
import { drawScene } from "./art";
import { BANNER_FADE_MS, BANNER_HOLD_MS, bannerFor, createFx, drawBanner, drawTrail } from "./fx";
import { cardAfterInput, holeFinished, initialState, nextPillLabel, pillDelayMs, reduce, statusText, titleCardAlpha } from "./game";
import styles from "./golf.module.css";
import { Scorecard } from "./scorecard";
import { createSound } from "./sound";

const PATH_HZ = 120;
const DROP_MS = 220;
const PULL_PX = 120; // drag distance (hole units) for full power
const MIN_PULL = 8; // a shorter pull is a tap, not a shot
const TRAIL_LEN = 12;
const BALL_R = 6;
const STEPS_PER_PATH_POINT = 4; // physics steps between path points
const CLACK_FULL_SPEED = 800; // wall-hit speed that gives a full-volume clack
const SOUND_KEY = "golf-sound";

function makeAudioContext(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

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

function drawTitleCard(ctx: CanvasRenderingContext2D, h: Hole, alpha: number) {
  const cx = h.width / 2;
  const cy = h.height / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(8, 14, 26, 0.72)";
  ctx.beginPath();
  ctx.roundRect(24, cy - 80, h.width - 48, 160, 16);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd43b";
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText(`HOLE ${h.number}`, cx, cy - 50);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText(h.name, cx, cy, h.width - 72);
  ctx.fillStyle = "#ced4da";
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText(`PAR ${h.par}`, cx, cy + 50);
  ctx.restore();
}

type Anim = { pos: Vec; scale: number };

export function GolfGame({ course }: { course: Hole[] }) {
  const [state, dispatch] = useReducer(reduce, course, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<Anim | null>(null);
  const rafRef = useRef(0);
  const timeRef = useRef(0); // ms since mount, drives the flag wave
  const dragRef = useRef(false);
  const pulledRef = useRef(false);
  const keyAimRef = useRef(false); // aiming with the keyboard: always show the aim line
  const startRef = useRef<Vec>({ x: 0, y: 0 });
  const fxRef = useRef(createFx(126));
  const trailRef = useRef<Vec[]>([]);
  const bannerRef = useRef<{ text: string; color: string; start: number } | null>(null);
  const lastRef = useRef(0);
  const cardStartRef = useRef<number | null>(null); // title card start (ms); null when dismissed or done
  const pillRef = useRef<HTMLButtonElement>(null);
  const [pillReady, setPillReady] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const soundRef = useRef(createSound(makeAudioContext));
  const [soundOn, setSoundOn] = useState(false); // off by default; the saved choice loads after mount

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SOUND_KEY) === "on") {
        soundRef.current.setEnabled(true);
        setSoundOn(true);
      }
    } catch {
      // storage blocked: stay off
    }
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    soundRef.current.setEnabled(next);
    setSoundOn(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // storage blocked: the choice just won't be remembered
    }
  };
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
    const now = performance.now();
    const fx = fxRef.current;
    fx.update(Math.min(50, Math.max(0, now - lastRef.current)));
    lastRef.current = now;
    const reduced = reducedMotion();
    const shake = reduced ? { x: 0, y: 0 } : fx.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    const anim = animRef.current;
    const pos = anim ? anim.pos : s.ball;
    const scale = anim ? anim.scale : s.sunk ? 0 : 1;
    const aiming = !anim && s.phase === "aiming";
    const showAim = aiming && (dragRef.current ? pulledRef.current : keyAimRef.current);
    drawScene(
      ctx,
      h,
      {
        ball: pos,
        ballScale: scale,
        aim: showAim ? { angle: s.angle, power: s.power } : null,
        hint: aiming && s.stroke === 0 && !dragRef.current,
        reducedMotion: reduced,
      },
      timeRef.current,
    );
    if (!reduced) {
      drawTrail(ctx, trailRef.current.slice(0, -1), BALL_R); // not the newest point: that is the ball
      fx.draw(ctx);
    }
    const b = bannerRef.current;
    if (b) {
      const age = now - b.start;
      if (age > BANNER_HOLD_MS + BANNER_FADE_MS) bannerRef.current = null;
      else drawBanner(ctx, h.width, h.height, b, age, reduced);
    }
    const cardStart = cardStartRef.current;
    if (cardStart !== null) {
      const a = titleCardAlpha(now - cardStart);
      if (a > 0) drawTitleCard(ctx, h, a);
      else cardStartRef.current = null;
    }
    ctx.restore();
  }, []);

  useEffect(draw, [draw, state]);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // A title card at the start of every hole (not under reduced motion).
  useEffect(() => {
    if (state.stroke === 0) cardStartRef.current = reducedMotion() ? null : performance.now();
  }, [state.holeIndex, state.stroke]);

  // The big button waits until the score banner starts to fade.
  const over = !state.rolling && state.phase !== "aiming";
  const sunk = state.sunk;
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(() => setPillReady(true), pillDelayMs(sunk, BANNER_HOLD_MS));
    return () => {
      window.clearTimeout(id);
      setPillReady(false);
      setShowCard(false);
    };
  }, [over, sunk, state.holeIndex]);
  useEffect(() => {
    if (pillReady) pillRef.current?.focus({ preventScroll: true });
  }, [pillReady]);

  // One loop keeps the flag waving; it pauses while the page is hidden and stops on unmount.
  useEffect(() => {
    if (reducedMotion()) return;
    const t0 = performance.now();
    let id = 0;
    const frame = (now: number) => {
      timeRef.current = Math.max(0, now - t0); // a frame's timestamp can be earlier than t0
      draw();
      id = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(id);
      id = document.hidden ? 0 : requestAnimationFrame(frame);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimationFrame(id);
    };
  }, [draw]);

  const shoot = useCallback(() => {
    const s = stateRef.current;
    if (s.rolling || s.phase !== "aiming" || animRef.current) return;
    const h = s.course[s.holeIndex];
    const result = simulateShot(h, s.ball, { angle: s.angle, power: s.power });
    dispatch({ type: "shoot", result });
    const strokes = s.stroke + 1;
    const sound = soundRef.current;
    sound.putt(s.power);
    const done = () => {
      animRef.current = null;
      trailRef.current = [];
      if (result.sunk) {
        bannerRef.current = { ...bannerFor(strokes, h.par), start: performance.now() };
        if (strokes < h.par) sound.cheer(); // birdie or better (a hole in one included)
        // Reduced motion has no frame loop: redraw once when the banner should go.
        if (reducedMotion()) window.setTimeout(draw, BANNER_HOLD_MS + 20);
      }
      dispatch({ type: "settle" });
    };
    if (reducedMotion() || result.path.length < 2) {
      if (result.sunk) sound.cup();
      done();
      return;
    }
    const t0 = performance.now();
    const travel = ((result.path.length - 1) / PATH_HZ) * 1000;
    const hits = result.hits ?? [];
    let nextHit = 0;
    let confettiDone = false;
    let cupDone = false;
    bannerRef.current = null;
    trailRef.current = [];
    const tick = (now: number) => {
      // A frame's timestamp can be a little earlier than t0 (fast displays), so never go below 0.
      const t = Math.max(0, now - t0);
      const pos = pathPosition(result.path, (Math.min(t, travel) / 1000) * PATH_HZ);
      const drop = result.sunk ? Math.max(0, t - travel) / DROP_MS : 0;
      const trail = trailRef.current;
      if (t < travel) {
        trail.push({ ...pos });
        if (trail.length > TRAIL_LEN + 1) trail.shift();
      }
      while (nextHit < hits.length && (hits[nextHit].step / STEPS_PER_PATH_POINT / PATH_HZ) * 1000 <= t) {
        fxRef.current.spark(hits[nextHit].pos, hits[nextHit].speed);
        sound.clack(hits[nextHit].speed / CLACK_FULL_SPEED);
        nextHit++;
      }
      if (result.sunk && t >= travel) {
        if (!cupDone) {
          cupDone = true;
          sound.cup();
        }
        Object.assign(pos, result.end);
        // A slight spiral into the cup as the ball shrinks.
        const d = Math.min(1, drop);
        pos.x += Math.cos(d * 4) * 3 * (1 - d);
        pos.y += Math.sin(d * 4) * 3 * (1 - d);
        if (trail.length > 0) trail.shift();
        if (drop >= 1 && !confettiDone) {
          confettiDone = true;
          fxRef.current.confetti(result.end);
        }
      }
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
    cardStartRef.current = cardAfterInput(cardStartRef.current, e.type);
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
    cardStartRef.current = cardAfterInput(cardStartRef.current, e.type);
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

  const last = state.phase === "finished";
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
              bannerRef.current = null;
              trailRef.current = [];
              dispatch({ type: "goto", holeIndex: i });
            }}
          >
            {h.number}
            {holeFinished(state.scores, i) && (
              <span className={styles.tick} aria-hidden="true">
                ✓
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className={styles.stage}>
      <button
        type="button"
        className={styles.mute}
        aria-pressed={soundOn}
        aria-label={soundOn ? "Sound on" : "Sound off"}
        onClick={toggleSound}
      >
        <span aria-hidden="true">{soundOn ? "🔊" : "🔇"}</span>
      </button>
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
      {over && pillReady && last && showCard && (
        <Scorecard course={course} scores={state.scores} onPlayAgain={() => dispatch({ type: "restart" })} />
      )}
      {over && pillReady && !(last && showCard) && (
        <button
          ref={pillRef}
          type="button"
          className={styles.nextPill}
          onClick={() => (last ? setShowCard(true) : dispatch({ type: "next" }))}
        >
          {nextPillLabel(last)}
        </button>
      )}
      </div>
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

function reducedMotion(): boolean {
  return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
