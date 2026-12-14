import { describe, expect, it } from "vitest";
import { renderBadge } from "./badge";

describe("renderBadge", () => {
  it("escapes <, >, & and quotes", () => {
    const svg = renderBadge(`a<b>&"c'`, "x", "#4f86f7");
    expect(svg).toContain("a&lt;b&gt;&amp;&quot;c&apos;");
    expect(svg).not.toContain("a<b>");
  });

  it("is wider for a long right-hand text than a short one", () => {
    const width = (s: string) => Number(/<svg[^>]* width="(\d+(?:\.\d+)?)"/.exec(s)![1]);
    expect(width(renderBadge("agent swarm", "100000 runs · $99999.99", "#4f86f7"))).toBeGreaterThan(
      width(renderBadge("agent swarm", "1 runs · $1.00", "#4f86f7")),
    );
  });

  it("renders a 20px flat badge with both colors and white text", () => {
    const svg = renderBadge("agent swarm", "42 runs · $12.34", "#4f86f7");
    expect(svg).toContain('height="20"');
    expect(svg).toContain('rx="3"');
    expect(svg).toContain("#0a1330");
    expect(svg).toContain("#4f86f7");
    expect(svg).toContain("#fff");
    expect(svg).toContain("42 runs · $12.34");
  });
});
