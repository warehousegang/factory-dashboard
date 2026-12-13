const REPO = "warehousegang/factory-dashboard";

// Public, unauthenticated GitHub REST call. Returns null on any failure or rate limit.
export async function fetchPrTitle(
  prNumber: number,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchFn(`https://api.github.com/repos/${REPO}/pulls/${prNumber}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    } as RequestInit);
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === "string" && data.title ? data.title : null;
  } catch {
    return null;
  }
}

export function prUrl(prNumber: number): string {
  return `https://github.com/${REPO}/pull/${prNumber}`;
}
