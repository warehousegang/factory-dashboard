// Cron `0 6 * * *`: the swarm runs daily at 06:00 UTC.
export const RUN_HOUR_UTC = 6;

// Next scheduled run strictly after `now`.
export function nextRunAt(now: Date): Date {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const day = now.getUTCDate();
  const today = Date.UTC(y, m, day, RUN_HOUR_UTC);
  return new Date(today > now.getTime() ? today : Date.UTC(y, m, day + 1, RUN_HOUR_UTC));
}
