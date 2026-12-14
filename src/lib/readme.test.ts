import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const readme = readFileSync(join(root, "README.md"), "utf8");
const SITE = "https://factory-dashboard-smoky-eight.vercel.app";

describe("README.md", () => {
  it("contains the live badge linking to the live site", () => {
    expect(readme).toContain(`![agent swarm](${SITE}/badge.svg)`);
    expect(readme).toContain(`](<${SITE}>)`);
  });

  it("has the required headings", () => {
    for (const h of ["How it works", "Guardrails", "Run it locally"]) {
      expect(readme).toMatch(new RegExp(`^#{1,3} ${h}\\s*$`, "m"));
    }
  });

  it("links every live-site path to a folder under src/app", () => {
    const paths = [...readme.matchAll(new RegExp(`${SITE}(/[A-Za-z0-9/_.-]+)`, "g"))].map((m) => m[1]!);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) {
      expect(existsSync(join(root, "src/app", p)), `${p} has no folder under src/app`).toBe(true);
    }
  });

  it("links to the architecture doc, which exists", () => {
    expect(readme).toContain("docs/architecture.md");
    expect(existsSync(join(root, "docs/architecture.md"))).toBe(true);
  });
});
