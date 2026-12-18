import type { Changelog } from "./queries/changelog";

export type ChangelogFilters = { status: string | null; model: string | null; night: string | null };
type SearchParams = Record<string, string | string[] | undefined>;

const KEYS = ["status", "model", "night"] as const;
const NIGHT_RE = /^\d{4}-\d{2}-\d{2}$/;

function first(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  if (typeof s !== "string") return null;
  return s.trim() === "" ? null : s;
}

export function parseChangelogFilters(searchParams: SearchParams): ChangelogFilters {
  return {
    status: first(searchParams.status),
    model: first(searchParams.model),
    night: first(searchParams.night),
  };
}

export function filterChangelog(changelog: Changelog, filters: ChangelogFilters): Changelog {
  const nightInvalid = filters.night !== null && !NIGHT_RE.test(filters.night);
  const nights = nightInvalid
    ? []
    : changelog.nights
        .filter((n) => filters.night === null || n.night === filters.night)
        .map((n) => ({
          night: n.night,
          cards: n.cards.filter(
            (c) =>
              (filters.status === null || c.status === filters.status) &&
              (filters.model === null || c.model === filters.model),
          ),
        }))
        .filter((n) => n.cards.length > 0);
  let runCount = 0;
  let totalCostUsd = 0;
  for (const n of nights) {
    for (const c of n.cards) {
      runCount += 1;
      totalCostUsd += Number(c.cost);
    }
  }
  return { nights, runCount, totalCostUsd };
}

export function changelogFilterOptions(changelog: Changelog): {
  statuses: string[];
  models: string[];
  nights: string[];
} {
  const statuses = new Set<string>();
  const models = new Set<string>();
  const nights = new Set<string>();
  for (const n of changelog.nights) {
    nights.add(n.night);
    for (const c of n.cards) {
      statuses.add(c.status);
      models.add(c.model);
    }
  }
  return { statuses: [...statuses].sort(), models: [...models].sort(), nights: [...nights].sort() };
}

export function changelogFilterHref(filters: ChangelogFilters): string {
  const parts = KEYS.flatMap((k) => {
    const v = filters[k];
    return v === null ? [] : [k + "=" + encodeURIComponent(v)];
  });
  return parts.length === 0 ? "/changelog" : "/changelog?" + parts.join("&");
}
