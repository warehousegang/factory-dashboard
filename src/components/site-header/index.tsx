import Link from "next/link";
import { REPO_URL } from "@/lib/queries/latest-run";
import { NavLink } from "./nav-link";
import styles from "./site-header.module.css";

const LINKS = [
  { href: "/runs", label: "Runs" },
  { href: "/trends", label: "Trends" },
  { href: "/failures", label: "Failures" },
  { href: "/changelog", label: "Changelog" },
  { href: "/live", label: "Live" },
  { href: "/how-it-works", label: "How it works" },
];

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>Factory</Link>
        <nav aria-label="Main" className={styles.nav}>
          {LINKS.map((l) => (
            <NavLink key={l.href} href={l.href}>{l.label}</NavLink>
          ))}
          <a href={REPO_URL}>GitHub</a>
        </nav>
      </div>
    </header>
  );
}
