import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createDb } from "@/db/client";
import { NightView } from "@/components/night";
import { PageReceipt } from "@/components/page-receipt";
import { getNight, nightHeadline, parseNightDate } from "@/lib/queries/night";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";

export const dynamic = "force-dynamic";

async function loadNight(raw: string) {
  const date = parseNightDate(raw);
  if (!date) return null;
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  return getNight(db, date).finally(close);
}

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const night = await loadNight((await params).date);
  if (!night) return {};
  const headline = nightHeadline(night);
  return { title: headline, description: headline };
}

async function loadReceipt() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    return await getPageReceiptForRoute(db, "/nights/[date]");
  } catch {
    return null; // a missing receipt must never break the page
  } finally {
    await close();
  }
}

export default async function NightPage({ params }: { params: Promise<{ date: string }> }) {
  const night = await loadNight((await params).date);
  if (!night) notFound();
  const receipt = await loadReceipt();
  return (
    <>
      <NightView night={night} />
      <PageReceipt receipt={receipt} />
    </>
  );
}
