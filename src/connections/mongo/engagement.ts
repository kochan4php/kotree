import { bossScoreCollection, reactionCollection } from './shared';

// ---------- Boss fight leaderboard (K27) ----------

export async function getBossLeaderboard(limit = 5): Promise<{ name: string; score: number }[]> {
  const collection = await bossScoreCollection();
  return collection
    .find({}, { projection: { _id: 0, name: 1, score: 1 }, maxTimeMS: 3_000 })
    .sort({ score: -1, createdAt: 1 })
    .limit(limit)
    .toArray();
}

export async function submitBossScore(name: string, score: number): Promise<{ name: string; score: number }[]> {
  const collection = await bossScoreCollection();
  await collection.insertOne({ name, score, createdAt: new Date() }, { maxTimeMS: 3_000 });
  return getBossLeaderboard();
}

// ---------- Note and project reactions (G1) ----------

export async function getReactionCounts(path: string): Promise<Record<string, number>> {
  const collection = await reactionCollection();
  const doc = await collection.findOne({ path }, { maxTimeMS: 3_000 });
  return doc?.counts ?? {};
}

export async function addReaction(path: string, kind: string): Promise<Record<string, number>> {
  const collection = await reactionCollection();
  const doc = await collection.findOneAndUpdate(
    { path },
    { $inc: { [`counts.${kind}`]: 1 } },
    { upsert: true, returnDocument: 'after', maxTimeMS: 3_000 },
  );
  return doc?.counts ?? {};
}
