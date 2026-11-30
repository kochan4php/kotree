import { ObjectId, type WithId } from 'mongodb';
import { pollVotesCollection, pollsCollection, type PollDoc } from './shared';

export interface PublicPoll {
  id: string;
  question: string;
  options: { label: string; count: number }[];
  total: number;
  createdAt: Date;
  closedAt?: Date;
}

const toPublicPoll = async (doc: WithId<PollDoc>): Promise<PublicPoll> => {
  const rows = await (await pollVotesCollection())
    .aggregate<{ _id: number; count: number }>(
      [
        { $match: { pollId: doc._id.toString() } },
        { $group: { _id: '$optionIndex', count: { $sum: 1 } } },
      ],
      { maxTimeMS: 3_000 },
    )
    .toArray();
  const byIndex = new Map(rows.map((row) => [row._id, row.count]));
  const options = doc.options.map((label, index) => ({ label, count: byIndex.get(index) ?? 0 }));
  return {
    id: doc._id.toString(),
    question: doc.question,
    options,
    total: options.reduce((sum, option) => sum + option.count, 0),
    createdAt: doc.createdAt,
    closedAt: doc.closedAt,
  };
};

// One active poll at a time: creating a new one closes whatever was open.
export async function createPoll(question: string, options: string[]): Promise<string> {
  const collection = await pollsCollection();
  await collection.updateMany(
    { closedAt: { $exists: false } },
    { $set: { closedAt: new Date() } },
    { maxTimeMS: 3_000 },
  );
  const { insertedId } = await collection.insertOne({ question, options, createdAt: new Date() }, { maxTimeMS: 3_000 });
  return insertedId.toString();
}

export async function closeActivePoll(): Promise<boolean> {
  const collection = await pollsCollection();
  const { modifiedCount } = await collection.updateMany(
    { closedAt: { $exists: false } },
    { $set: { closedAt: new Date() } },
    { maxTimeMS: 3_000 },
  );
  return modifiedCount > 0;
}

export async function getActivePoll(): Promise<PublicPoll | null> {
  const collection = await pollsCollection();
  const doc = await collection.findOne({ closedAt: { $exists: false } }, { maxTimeMS: 3_000 });
  return doc ? toPublicPoll(doc) : null;
}

export async function getArchivedPolls(limit = 3): Promise<PublicPoll[]> {
  const collection = await pollsCollection();
  const docs = await collection
    .find({ closedAt: { $exists: true } }, { maxTimeMS: 3_000 })
    .sort({ closedAt: -1 })
    .limit(limit)
    .toArray();
  return Promise.all(docs.map(toPublicPoll));
}

// M44: one vote per hashed IP per day — enforced by a unique index, not the UI.
export async function votePoll(
  pollId: string,
  optionIndex: number,
  ipHash: string,
): Promise<'ok' | 'duplicate' | 'missing' | 'closed'> {
  if (!ObjectId.isValid(pollId)) return 'missing';
  const collection = await pollsCollection();
  const poll = await collection.findOne({ _id: new ObjectId(pollId) }, { maxTimeMS: 3_000 });
  if (!poll) return 'missing';
  if (poll.closedAt) return 'closed';
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) return 'missing';
  const day = new Date().toISOString().slice(0, 10);
  try {
    await (await pollVotesCollection()).insertOne({ pollId, optionIndex, ip: ipHash, day }, { maxTimeMS: 3_000 });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return 'duplicate';
    throw err;
  }
  return 'ok';
}
