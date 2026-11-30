import { dailyCountersCollection, rateLimitsCollection } from './shared';

// ---------- Cross-instance rate limiting (K6) ----------

// Fixed-window counter: one small doc per key per bucket. The TTL index on
// expiresAt removes stale buckets; callers compare the returned count.
export async function consumeRateHit(key: string, windowMs = 60_000): Promise<number> {
  const bucket = Math.floor(Date.now() / windowMs);
  const collection = await rateLimitsCollection();
  const doc = await collection.findOneAndUpdate(
    { _id: `${bucket}:${key}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) } },
    { upsert: true, returnDocument: 'after', maxTimeMS: 3_000 }
  );
  return doc?.count ?? 1;
}

// Atomic cross-instance daily budget (spend control for the Gemini proxy).
// Date-keyed doc + $inc upsert: safe under concurrent serverless instances.
// Fails OPEN (returns true) when Mongo is unreachable — a DB hiccup must
// never kill the chat, and the in-memory limits still apply.
export async function consumeDailyBudget(key: string, max: number): Promise<boolean> {
  const collection = dailyCountersCollection();
  const today = new Date().toISOString().slice(0, 10);
  try {
    const doc = await (await collection).findOneAndUpdate(
      { _id: `${key}:${today}` },
      { $inc: { count: 1 } },
      { upsert: true, returnDocument: 'after', maxTimeMS: 3_000 }
    );
    return (doc?.count ?? 0) <= max;
  } catch {
    return true; // fail open
  }
}
