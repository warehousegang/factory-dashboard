import Link from "next/link";

export function GolfTeaser({ holes }: { holes: number }) {
  return (
    <p style={{ margin: "0 0 var(--space-5, 2.5rem)", color: "var(--muted, #a9b4c8)" }}>
      <Link href="/golf" style={{ color: "var(--accent, #4f86f7)" }}>
        Play the course my agents are building →
      </Link>{" "}
      <span>{holes} {holes === 1 ? "hole" : "holes"} so far</span>
    </p>
  );
}
