import Link from "next/link";

const button = { padding: "0.6rem 1.1rem", border: "1px solid currentColor", borderRadius: 6, textDecoration: "none", color: "inherit" } as const;

export function Hero() {
  return (
    <section>
      <h1>This site is built every night by an AI agent swarm.</h1>
      <p>Claude agents pick tickets, write the code and open pull requests while I sleep. Every run, PR and cent is public.</p>
      <p style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <Link href="/runs" style={button}>See every run</Link>
        <Link href="/how-it-works" style={button}>How it works</Link>
        <a href="https://github.com/warehousegang/factory-dashboard" style={button}>Source</a>
      </p>
    </section>
  );
}
