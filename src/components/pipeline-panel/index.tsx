"use client";

import { useEffect, useState } from "react";
import { STAGES, stageAt, tokenLabel, tokenX, trailPositions } from "@/lib/pipeline-animation";
import styles from "./pipeline-panel.module.css";

const LOOP_MS = 7000;
const TRAIL_DOTS = 4;

// Server render and reduced motion both show the still frame: token on MERGE, all stages lit.
export function PipelinePanel({ live }: { live: boolean }) {
  const [progress, setProgress] = useState(1);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      // Travel for the first 85% of the loop, then hold on MERGE before restarting.
      setProgress(Math.min(1, (((t - start) % LOOP_MS) / LOOP_MS) / 0.85));
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      if (mq.matches) {
        setAnimating(false);
        setProgress(1);
      } else {
        setAnimating(true);
        raf = requestAnimationFrame(tick);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", sync);
    };
  }, []);

  const active = stageAt(progress);
  const label = tokenLabel(progress);
  const activeIndex = STAGES.indexOf(active);

  return (
    <div className={styles.panel} data-testid="pipeline-panel">
      <div className={styles.header}>
        <span className={live ? styles.dotLive : styles.dotIdle} data-testid="pipeline-dot" data-live={live} />
        <span>
          NIGHTLY RUN · <span className={styles.mint}>CI + AI REVIEW</span>
        </span>
      </div>
      <div className={styles.stage}>
        <div className={styles.track} aria-hidden="true">
          {animating &&
            trailPositions(progress, TRAIL_DOTS).map((x, i) => (
              <span key={i} className={styles.trail} style={{ left: `${x}%`, opacity: 0.6 - i * 0.14 }} />
            ))}
          <span
            className={`${styles.token} ${label === "PR" ? styles.pr : ""}`}
            style={{ left: `${tokenX(progress)}%` }}
            data-testid="pipeline-token"
            data-stage={active}
            data-label={label}
          >
            {label}
          </span>
        </div>
      </div>
      <ol className={styles.chips}>
        {STAGES.map((s, i) => (
          <li
            key={s}
            className={`${styles.chip} ${!animating || i === activeIndex ? styles.lit : ""}`}
            data-testid={`stage-${s}`}
            data-active={!animating || i === activeIndex}
          >
            {s.toUpperCase()}
          </li>
        ))}
      </ol>
    </div>
  );
}
