import type { ChangelogCard as Card } from "@/lib/queries/changelog";

export function ChangelogCard({ card }: { card: Card }) {
  return (
    <li data-testid="changelog-card">
      <strong>{card.ticket}</strong>{" "}
      <a href={card.prUrl}>{card.prTitle}</a>
      <div>
        {card.status} · {card.model} · {card.minutes} min · ${card.costUsd.toFixed(2)}
      </div>
    </li>
  );
}
