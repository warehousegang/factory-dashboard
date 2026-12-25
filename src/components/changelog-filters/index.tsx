import { type ChangelogFilters, changelogFilterHref, type changelogFilterOptions } from "@/lib/changelog-filter";

type Options = ReturnType<typeof changelogFilterOptions>;

const focusCss =
  "[data-testid=changelog-filters] a:focus-visible{outline:3px solid var(--accent, #4f86f7);outline-offset:2px}";

const groups: { label: string; key: keyof ChangelogFilters; list: keyof Options }[] = [
  { label: "Status", key: "status", list: "statuses" },
  { label: "Model", key: "model", list: "models" },
  { label: "Night", key: "night", list: "nights" },
];

export function ChangelogFilterBar({ options, filters }: { options: Options; filters: ChangelogFilters }) {
  const link = (key: keyof ChangelogFilters, value: string | null, text: string) => (
    <a
      key={text}
      href={changelogFilterHref({ ...filters, [key]: value })}
      aria-current={filters[key] === value ? "true" : undefined}
      style={{
        padding: "0.25rem 0.5rem",
        border: "1px solid var(--border, #8884)",
        borderRadius: 6,
        color: "var(--fg, inherit)",
        overflowWrap: "anywhere",
        fontWeight: filters[key] === value ? 700 : 400,
      }}
    >
      {text}
    </a>
  );
  return (
    <nav
      aria-label="Changelog filters"
      data-testid="changelog-filters"
      style={{ display: "flex", flexWrap: "wrap", gap: "1rem", minWidth: 0 }}
    >
      <style>{focusCss}</style>
      {groups.map((g) => (
        <div key={g.key} style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <strong>{g.label}</strong>
          {link(g.key, null, "All")}
          {options[g.list].map((v) => link(g.key, v, v))}
        </div>
      ))}
    </nav>
  );
}
