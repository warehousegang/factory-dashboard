import Link from "next/link";
import { REPO_URL } from "@/lib/queries/latest-run";
import styles from "./hero.module.css";

export function Hero() {
  return (
    <section className={styles.hero}>
      <h1>This site is built every night by an AI agent swarm.</h1>
      <p className={styles.sub}>
        Claude agents pick tickets, write the code and open pull requests while I sleep. Every run, PR and cent is public.
      </p>
      <div className={styles.actions}>
        <Link href="/runs" className={styles.primary}>See every run</Link>
        <Link href="/how-it-works" className={styles.secondary}>How the swarm works</Link>
        <a href={REPO_URL} className={styles.secondary}>Source</a>
      </div>
    </section>
  );
}
