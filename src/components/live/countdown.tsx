"use client";

import { useEffect, useState } from "react";
import { nextRunAt } from "@/lib/schedule";
import styles from "./live.module.css";

function remaining(now: Date) {
  // Recompute the target on every tick so it rolls over to the next night.
  const target = nextRunAt(now);
  const mins = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 60_000));
  return { target, hours: Math.floor(mins / 60), minutes: mins % 60 };
}

export function Countdown() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <p data-testid="countdown">Next run: calculating…</p>;
  const { target, hours, minutes } = remaining(now);
  return (
    <p className={styles.countdown} data-testid="countdown">
      Next run in <strong>{hours} h {minutes} min</strong>, at{" "}
      <time dateTime={target.toISOString()}>{target.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>
    </p>
  );
}
