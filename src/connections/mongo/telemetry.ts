import { ObjectId } from 'mongodb';
import { createHash } from 'crypto';
import { claimDailyClick } from './links';
import {
  clientErrorsCollection,
  pageViewsCollection,
  uptimeCollection,
  type ClientError,
  type UptimeDay,
} from './shared';
import { getVitalsP75 } from './vitals';

// ---------- Client error reports (R41, deduped in K7) ----------

// K7: identical errors collapse into one row (hash upsert) with a count, so
// a broken image spamming every page load doesn't flood the admin. Retention
// stays 7 days after first sight via the TTL index; a long-lived recurring
// error is re-inserted after that, which is fine at this scale.
export async function addClientError(entry: { message: string; source: string; stack?: string; url?: string }): Promise<void> {
  const collection = await clientErrorsCollection();
  const hash = createHash('sha256').update(`${entry.source}:${entry.message}`).digest('hex').slice(0, 32);
  const now = new Date();
  await collection.updateOne(
    { hash },
    {
      $inc: { count: 1 },
      $set: { message: entry.message, stack: entry.stack, url: entry.url, lastSeenAt: now },
      // resolved is left alone on recurrence: the fix decision is the owner's
      $setOnInsert: { hash, source: entry.source, createdAt: now, resolved: false },
    },
    { upsert: true, maxTimeMS: 3_000 }
  );
}

export async function getClientErrors(limit = 20): Promise<ClientError[]> {
  const collection = await clientErrorsCollection();
  const docs = await collection
    .find({ resolved: { $ne: true } }, { maxTimeMS: 3_000 })
    .sort({ lastSeenAt: -1, createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map((d) => ({
    id: d._id.toString(),
    message: d.message,
    source: d.source,
    stack: d.stack,
    url: d.url,
    count: d.count ?? 1,
    resolved: d.resolved ?? false,
    createdAt: d.createdAt,
    lastSeenAt: d.lastSeenAt ?? d.createdAt,
  }));
}

export async function resolveClientError(id: string, resolved: boolean): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await clientErrorsCollection();
  const { matchedCount } = await collection.updateOne({ _id: new ObjectId(id) }, { $set: { resolved } }, { maxTimeMS: 3_000 });
  return matchedCount === 1;
}

// ---------- Pageviews (K3) ----------

// One view per visitor per page per day, reusing the click-claim pattern
// (unique _id insert = free dedupe).
export async function recordPageView(path: string, visitorHash: string): Promise<void> {
  const first = await claimDailyClick(`page:${path}`, visitorHash);
  if (!first) return;
  const day = new Date().toISOString().slice(0, 10);
  const collection = await pageViewsCollection();
  await collection.updateOne(
    { _id: `${day}:${path}` },
    { $inc: { count: 1 }, $setOnInsert: { day, path } },
    { upsert: true, maxTimeMS: 3_000 }
  );
}

export async function getPageViews(days = 7): Promise<{ path: string; count: number }[]> {
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const collection = await pageViewsCollection();
  const rows = await collection
    .aggregate<{ _id: string; count: number }>([
      { $match: { day: { $gte: since } } },
      { $group: { _id: '$path', count: { $sum: '$count' } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ], { maxTimeMS: 3_000 })
    .toArray();
  return rows.map((row) => ({ path: row._id, count: row.count }));
}

// ---------- Uptime heartbeats (H1) ----------

// H1: every healthy /api/health answer is one beat, rolled up per day. A beat
// can only be written when Mongo answered, so the absence of one means "nobody
// pinged", never "the site was down" — the status page says so in as many words.
export async function recordHealthBeat(ms: number): Promise<void> {
  const collection = await uptimeCollection();
  const now = new Date();
  await collection.updateOne(
    { day: now.toISOString().slice(0, 10) },
    { $inc: { beats: 1 }, $set: { lastMs: ms, lastAt: now } },
    { upsert: true, maxTimeMS: 3_000 },
  );
}

export async function getUptimeDays(days = 30): Promise<UptimeDay[]> {
  try {
    const collection = await uptimeCollection();
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const docs = await collection.find({ day: { $gte: since } }, { maxTimeMS: 3_000 }).sort({ day: 1 }).toArray();
    return docs.map((doc) => ({
      day: doc.day,
      beats: doc.beats,
      lastMs: doc.lastMs,
      lastAt: doc.lastAt,
    }));
  } catch {
    return [];
  }
}

// ---------- CSP violations (M65) ----------

export interface CspViolation {
  message: string;
  count: number;
  lastSeenAt: Date;
}

export async function getTopCspViolations(limit = 5): Promise<CspViolation[]> {
  const collection = await clientErrorsCollection();
  const rows = await collection
    .aggregate<{ _id: string; count: number; lastSeenAt: Date }>(
      [
        { $match: { source: 'csp' } },
        { $group: { _id: '$message', count: { $sum: '$count' }, lastSeenAt: { $max: '$lastSeenAt' } } },
        { $sort: { count: -1, lastSeenAt: -1 } },
        { $limit: limit },
      ],
      { maxTimeMS: 3_000 },
    )
    .toArray();
  return rows.map((row) => ({ message: row._id, count: row.count, lastSeenAt: row.lastSeenAt }));
}

// M63: the alert workflow polls /api/health and compares this against a
// repository-variable threshold; a Mongo hiccup reports zero rather than 500.
export async function getCspViolationCount24h(): Promise<number> {
  try {
    const collection = await clientErrorsCollection();
    const rows = await collection
      .aggregate<{ total: number }>(
        [
          {
            $match: {
              source: 'csp',
              lastSeenAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
            },
          },
          { $group: { _id: null, total: { $sum: '$count' } } },
        ],
        { maxTimeMS: 3_000 },
      )
      .toArray();
    return rows[0]?.total ?? 0;
  } catch {
    return 0;
  }
}

// H2: how many distinct app errors are still live — the CSP stream has its own
// counter, so this one deliberately ignores it. One broken build shows up here
// as a handful of rows; a quiet day reads as zero.
export async function getAppErrorCount24h(): Promise<number> {
  try {
    const collection = await clientErrorsCollection();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return await collection.countDocuments(
      {
        source: { $ne: 'csp' },
        resolved: false,
        $or: [{ lastSeenAt: { $gte: since } }, { createdAt: { $gte: since } }],
      },
      { maxTimeMS: 3_000 },
    );
  } catch {
    return 0;
  }
}

// H2: the slowest LCP p75 across pages this week, or null when there is not
// enough data to accuse anyone. Five samples is the floor — one slow phone on
// a train is not a regression.
export async function getWorstLcpP75(days = 7): Promise<number | null> {
  try {
    const rows = await getVitalsP75(days);
    const lcp = rows.filter((row) => row.metric === 'LCP' && row.total >= 5);
    if (lcp.length === 0) return null;
    return Math.max(...lcp.map((row) => row.p75));
  } catch {
    return null;
  }
}


