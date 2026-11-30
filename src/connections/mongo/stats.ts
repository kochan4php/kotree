import { longestStreak } from '@/lib/stats-delta';
import { getDailyClickCounts, getLinkCounts } from './links';
import { dailyClicksCollection, guestbookCollection } from './shared';

// ---------- Public stats (K26) and Kotree Wrapped (K29) ----------
// All read-only aggregates, all fail soft: a missing database renders zeros
// instead of taking the page down.

export interface StatsLink {
  name: string;
  count: number;
}

export interface PublicStats {
  totalClicks: number;
  topLinks: StatsLink[];
  last30Days: { day: string; count: number }[];
  topReactions: { emoji: string; count: number }[];
  guestbookCount: number;
}

async function getTopReactions(limit = 5): Promise<{ emoji: string; count: number }[]> {
  const collection = await guestbookCollection();
  const rows = await collection
    .aggregate<{ _id: string; count: number }>([
      { $match: { reactions: { $exists: true } } },
      { $project: { r: { $objectToArray: '$reactions' } } },
      { $unwind: '$r' },
      { $group: { _id: '$r.k', count: { $sum: '$r.v' } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ], { maxTimeMS: 3_000 })
    .toArray();
  return rows.map((row) => ({ emoji: row._id, count: row.count }));
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const [links, last30Days, topReactions, guestbookCount] = await Promise.all([
      getLinkCounts(),
      getDailyClickCounts(30),
      getTopReactions(5),
      guestbookCollection().then((collection) => collection.countDocuments({}, { maxTimeMS: 3_000 })),
    ]);
    const topLinks = links
      .filter((link) => link.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    return {
      totalClicks: links.reduce((sum, link) => sum + link.count, 0),
      topLinks,
      last30Days,
      topReactions,
      guestbookCount,
    };
  } catch {
    return { totalClicks: 0, topLinks: [], last30Days: [], topReactions: [], guestbookCount: 0 };
  }
}

export interface YearStats {
  year: number;
  yearClicks: number;
  topLink: StatsLink | null;
  busiestDay: { day: string; count: number } | null;
  guestbookCount: number;
  topReaction: { emoji: string; count: number } | null;
  // G6: the longest run of days with a click, and the UTC hour the wall is
  // busiest in — the two readings the recap was missing.
  longestStreak: number;
  busiestHour: number | null;
}

export async function getYearStats(year: number): Promise<YearStats> {
  try {
    const collection = await dailyClicksCollection();
    const inYear = { $gte: `${year}-01-01`, $lte: `${year}-12-31` };
    const [totalRows, topLinkRows, busiestRows, guestbookCount, reactions, activeDays, busiestHourRows] =
      await Promise.all([
      collection
        .aggregate<{ count: number }>([{ $match: { day: inYear } }, { $group: { _id: null, count: { $sum: '$count' } } }], { maxTimeMS: 3_000 })
        .toArray(),
      collection
        .aggregate<{ _id: string; count: number }>([
          { $match: { day: inYear } },
          { $group: { _id: '$name', count: { $sum: '$count' } } },
          { $sort: { count: -1 } },
          { $limit: 1 },
        ], { maxTimeMS: 3_000 })
        .toArray(),
      collection
        .aggregate<{ _id: string; count: number }>([
          { $match: { day: inYear } },
          { $group: { _id: '$day', count: { $sum: '$count' } } },
          { $sort: { count: -1 } },
          { $limit: 1 },
        ], { maxTimeMS: 3_000 })
        .toArray(),
      guestbookCollection().then((entries) =>
        entries.countDocuments({
          createdAt: { $gte: new Date(`${year}-01-01T00:00:00Z`), $lte: new Date(`${year}-12-31T23:59:59Z`) },
        }, { maxTimeMS: 3_000 })
      ),
      getTopReactions(1),
      // G6: which days had a click (for the streak), and when the wall talks
      collection.distinct('day', { day: inYear, count: { $gt: 0 } }, { maxTimeMS: 3_000 }),
      guestbookCollection().then((entries) =>
        entries
          .aggregate<{ _id: number; count: number }>(
            [
              {
                $match: {
                  createdAt: {
                    $gte: new Date(`${year}-01-01T00:00:00Z`),
                    $lte: new Date(`${year}-12-31T23:59:59Z`),
                  },
                },
              },
              { $group: { _id: { $hour: '$createdAt' }, count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
              { $limit: 1 },
            ],
            { maxTimeMS: 3_000 }
          )
          .toArray()
      ),
    ]);
    return {
      year,
      yearClicks: totalRows[0]?.count ?? 0,
      topLink: topLinkRows[0] ? { name: topLinkRows[0]._id, count: topLinkRows[0].count } : null,
      busiestDay: busiestRows[0] ? { day: busiestRows[0]._id, count: busiestRows[0].count } : null,
      guestbookCount,
      topReaction: reactions[0] ?? null,
      longestStreak: longestStreak(activeDays),
      busiestHour: busiestHourRows[0]?._id ?? null,
    };
  } catch {
    return {
      year,
      yearClicks: 0,
      topLink: null,
      busiestDay: null,
      guestbookCount: 0,
      topReaction: null,
      longestStreak: 0,
      busiestHour: null,
    };
  }
}
