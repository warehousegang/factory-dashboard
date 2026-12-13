import type { ReactNode } from "react";
import Link from "next/link";
import { REPO_URL } from "@/lib/queries/latest-run";
import { PipelinePanel } from "@/components/pipeline-panel";
import styles from "./hero.module.css";

export function Hero({ live, children }: { live: boolean; children?: ReactNode }) {
  return (
    <section className={styles.hero}>
      <div className={styles.columns}>
        <div className={styles.left}>
          <p className={styles.breadcrumb}>
            <a href="https://thomashoward.dev">thomashoward.dev</a> / agent swarm
          </p>
          <p className={styles.eyebrow}>OPEN SOURCE · BUILT NIGHTLY SINCE DECEMBER 2026</p>
          <div className={styles.wordmark} aria-hidden="true" data-testid="wordmark">
            <span className={styles.light}>agent</span> <span className={styles.heavy}>swarm.</span>
          </div>
          <h1>This site is built every night by an AI agent swarm.</h1>
          <p className={styles.sub}>
            Claude agents pick tickets, write the code and open pull requests while I sleep. Every run, PR and cent is public.
          </p>
          <div className={styles.actions}>
            <Link href="/runs" className={styles.primary}>See every run<span aria-hidden="true"> ↗</span></Link>
            <Link href="/how-it-works" className={styles.secondary}>How the swarm works<span aria-hidden="true"> →</span></Link>
            <a href={REPO_URL} className={styles.secondary}>Source<span aria-hidden="true"> →</span></a>
          </div>
        </div>
        <div className={styles.right}>
          <PipelinePanel live={live} />
        </div>
      </div>
      {children}
    </section>
  );
}
