import Link from "next/link";
import styles from "./states.module.css";

export function NotFoundView() {
  return (
    <main>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>404</p>
        <h1>Nothing here.</h1>
        <p className={styles.text}>That page doesn&apos;t exist.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/">Home</Link>
          <Link className={styles.secondary} href="/runs">Runs</Link>
        </div>
      </section>
    </main>
  );
}

// Takes no error prop on purpose: visitors must never see error details.
export function ErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <main>
      <section className={styles.panel} role="alert">
        <p className={styles.eyebrow}>Error</p>
        <h1>Something went wrong loading this page.</h1>
        <p className={styles.text}>The swarm&apos;s data is temporarily unavailable.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={onRetry}>Try again</button>
        </div>
      </section>
    </main>
  );
}

export function LoadingView() {
  return (
    <main aria-busy="true">
      <section className={styles.panel}>
        <p className={styles.sr}>Loading…</p>
        <div className={styles.bars} aria-hidden="true" data-testid="loading-skeleton">
          <div className={styles.bar} />
          <div className={styles.bar} />
          <div className={styles.bar} />
        </div>
      </section>
    </main>
  );
}
