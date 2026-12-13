// Nightly swarm schedule: cron `23 6 * * *` (06:23 UTC).
export const RUN_HOUR_UTC = 6;
export const RUN_MINUTE_UTC = 23;

const DAY_MS = 86_400_000;

function runOnSameUtcDay(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), RUN_HOUR_UTC, RUN_MINUTE_UTC);
}

// First scheduled run strictly after `now`.
export function nextRunAt(now: Date): Date {
  const today = runOnSameUtcDay(now);
  return new Date(today > now.getTime() ? today : today + DAY_MS);
}

// Most recent scheduled run at or before `now`.
export function previousRunAt(now: Date): Date {
  const today = runOnSameUtcDay(now);
  return new Date(today <= now.getTime() ? today : today - DAY_MS);
}
