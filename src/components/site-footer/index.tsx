import { createDb } from "@/db/client";
import { type FooterReceipt, footerReceipt, getFooterReceipt } from "@/lib/queries/latest-run";
import styles from "./site-footer.module.css";

export async function SiteFooter() {
  let receipt: FooterReceipt;
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    receipt = await getFooterReceipt(db).finally(close);
  } catch {
    receipt = footerReceipt(null);
  }
  return (
    <footer className={styles.footer}>
      <p data-testid="footer-receipt">
        {receipt.text}
        {receipt.prUrl && (
          <>
            {" · "}
            <a href={receipt.prUrl}>PR</a>
          </>
        )}
      </p>
    </footer>
  );
}
