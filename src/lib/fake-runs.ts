import type { NewRun } from "@/db/schema";

export const RUN_STATUSES = ["queued", "running", "succeeded", "failed"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

const MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"];
const BASE_TIME = Date.UTC(2026, 11, 1);

// mulberry32: small seeded PRNG so seed data is reproducible.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type FakeRun = Omit<NewRun, "id"> & { status: RunStatus; startedAt: Date; finishedAt: Date | null; prNumber: number | null };

export function generateFakeRuns(count: number, seed: number): FakeRun[] {
  const rand = rng(seed);
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  return Array.from({ length: count }, (_, i) => {
    const status = RUN_STATUSES[int(0, RUN_STATUSES.length - 1)];
    const minutes = status === "queued" ? 0 : int(1, 90);
    const startedAt = new Date(BASE_TIME + i * 3_600_000 + int(0, 3_599) * 1000);
    const finished = status === "succeeded" || status === "failed";
    return {
      ticket: `FAC-${int(1, 200)}`,
      prNumber: finished || status === "running" ? int(1, 500) : null,
      status,
      turns: status === "queued" ? 0 : int(1, 120),
      minutes,
      costUsd: (status === "queued" ? 0 : rand() * 12).toFixed(4),
      model: MODELS[int(0, MODELS.length - 1)],
      startedAt,
      finishedAt: finished ? new Date(startedAt.getTime() + minutes * 60_000) : null,
    };
  });
}
