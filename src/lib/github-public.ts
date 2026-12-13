import { REPO_URL } from "./queries/latest-run";

const API = "https://api.github.com/repos/" + REPO_URL.split("github.com/")[1] + "/pulls";

// Unauthenticated, server-side only. Any failure just omits that PR from the map.
export async function fetchPrTitles(numbers: number[], fetchFn: typeof fetch = fetch): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  await Promise.all(
    [...new Set(numbers)].map(async (n) => {
      try {
        const res = await fetchFn(API + "/" + n, {
          headers: { Accept: "application/vnd.github+json" },
          next: { revalidate: 3600 },
        } as RequestInit);
        if (!res.ok) return;
        const body = (await res.json()) as { title?: unknown };
        if (typeof body.title === "string" && body.title) out.set(n, body.title);
      } catch {
        // rate limit / network / bad JSON: caller falls back to "PR #<n>"
      }
    }),
  );
  return out;
}
