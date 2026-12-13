"use client";

import { ErrorView } from "@/components/states";

// The error is deliberately not used: no message, digest or stack reaches the page.
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <ErrorView onRetry={reset} />;
}
