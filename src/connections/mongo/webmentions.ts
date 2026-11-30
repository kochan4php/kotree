import { ObjectId } from 'mongodb';
import { webmentionsCollection, type Webmention } from './shared';

export interface AdminWebmention extends Webmention {
  id: string;
}

export async function addWebmention(
  entry: Omit<Webmention, 'status' | 'createdAt'>,
): Promise<'ok' | 'duplicate'> {
  const collection = await webmentionsCollection();
  try {
    await collection.insertOne({ ...entry, status: 'pending', createdAt: new Date() }, { maxTimeMS: 3_000 });
    return 'ok';
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return 'duplicate';
    throw err;
  }
}

export async function getAdminWebmentions(limit = 100): Promise<AdminWebmention[]> {
  const collection = await webmentionsCollection();
  const docs = await collection.find({}, { maxTimeMS: 3_000 }).sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map((doc) => ({ ...doc, id: doc._id.toString() }));
}

export async function setWebmentionStatus(
  id: string,
  status: 'approved' | 'rejected' | 'pending',
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await webmentionsCollection();
  const { matchedCount } = await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { status } },
    { maxTimeMS: 3_000 },
  );
  return matchedCount === 1;
}

export async function deleteWebmention(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await webmentionsCollection();
  const { deletedCount } = await collection.deleteOne({ _id: new ObjectId(id) }, { maxTimeMS: 3_000 });
  return deletedCount === 1;
}

export async function getApprovedWebmentions(target: string, limit = 20): Promise<AdminWebmention[]> {
  const collection = await webmentionsCollection();
  const docs = await collection
    .find({ target, status: 'approved' }, { maxTimeMS: 3_000 })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map((doc) => ({ ...doc, id: doc._id.toString() }));
}
