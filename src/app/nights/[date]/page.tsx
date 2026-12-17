import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createDb } from "@/db/client";
import { NightView } from "@/components/night";
import { getNight, nightHeadline, parseNightDate } from "@/lib/queries/night";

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

export default async function NightPage({ params }: { params: Promise<{ date: string }> }) {
  const night = await loadNight((await params).date);
  if (!night) notFound();
  return <NightView night={night} />;
}
