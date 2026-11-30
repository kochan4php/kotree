import type { LinkCounter } from '@/interfaces';
import { dailyClicksCollection, linkCounterCollection, visitorClaimsCollection } from './shared';

export async function getLinkCounts(): Promise<LinkCounter[]> {
  const collection = await linkCounterCollection();
  // M25: every operation carries a server-side timeout — a stuck query must
  // never hold a serverless invocation open.
  return collection.find({}, { projection: { _id: 0, name: 1, count: 1 }, maxTimeMS: 3_000 }).toArray();
}

export async function incrementLinkCount(name: string, count: number = 1): Promise<void> {
  const collection = await linkCounterCollection();
  await collection.updateOne({ name }, { $inc: { count } }, { upsert: true, maxTimeMS: 3_000 });
  // Daily rollup for the admin trend chart — one small doc per link per day
  const day = new Date().toISOString().slice(0, 10);
  const daily = await dailyClicksCollection();
  await daily.updateOne({ day, name }, { $inc: { count } }, { upsert: true, maxTimeMS: 3_000 });
}

// Last N days of click totals, zero-filled so quiet days show as gaps
export async function getDailyClickCounts(days = 14): Promise<{ day: string; count: number }[]> {
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const collection = await dailyClicksCollection();
  const rows = await collection
    .aggregate<{ _id: string; count: number }>([
      { $match: { day: { $gte: since } } },
      { $group: { _id: '$day', count: { $sum: '$count' } } },
    ], { maxTimeMS: 3_000 })
    .toArray();
  const byDay = new Map(rows.map((row) => [row._id, row.count]));
  const out: { day: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    out.push({ day, count: byDay.get(day) ?? 0 });
  }
  return out;
}

export async function claimDailyClick(linkName: string, visitorHash: string): Promise<boolean> {
  const collection = await visitorClaimsCollection();
  const day = new Date().toISOString().slice(0, 10);
  try {
    await collection.insertOne({ _id: `${day}:${linkName}:${visitorHash}`, createdAt: new Date() }, { maxTimeMS: 3_000 });
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return false; // already counted today
    return true; // DB hiccup — count the click rather than losing it
  }
}
