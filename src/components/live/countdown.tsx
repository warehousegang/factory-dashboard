"use client";
import { useEffect, useState } from "react";

function format(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(mins / 60)} h ${mins % 60} min`;
}

export function Countdown({ nextRunIso }: { nextRunIso: string }) {
  const target = new Date(nextRunIso);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return (
    <p>
      Next run in <strong data-testid="countdown">{now === null ? "…" : format(target.getTime() - now)}</strong>
      {now !== null && (
        <>
          {" "}
          (at <span data-testid="next-run-local">{target.toLocaleString()}</span>)
        </>
      )}
    </p>
  );
}
