import { ObjectId, type WithId } from 'mongodb';
import {
  guestbookBansCollection,
  guestbookCollection,
  guestbookReactionsCollection,
  hashIp,
  type GuestbookEntry,
} from './shared';

// Public shape: id is exposed so entries can be permalinked and reacted to.
export interface PublicGuestbookEntry {
  id: string;
  message: string;
  createdAt: Date;
  reactions?: Record<string, number>;
  pinned?: boolean;
  edited?: boolean;
  reply?: { message: string; at: Date };
}

const toPublicEntry = (d: WithId<GuestbookEntry>): PublicGuestbookEntry => ({
  id: d._id.toString(),
  message: d.message,
  createdAt: d.createdAt,
  reactions: d.reactions,
  pinned: d.pinned,
  edited: Boolean(d.editedAt),
  reply: d.reply,
});

// K30 sort modes: 'newest' (pinned float to the top of page 1 only) and
// 'top' (most ❤️ first). Hidden entries never leave the moderation queue.
export type GuestbookSort = 'newest' | 'top';

export async function getGuestbookEntries(
  limit = 50,
  before?: string,
  sort: GuestbookSort = 'newest',
): Promise<PublicGuestbookEntry[]> {
  const collection = await guestbookCollection();
  // ip/userAgent are moderation data, never exposed to clients (privacy)
  const projection = { ip: 0, userAgent: 0 };

  if (sort === 'top') {
    const docs = await collection
      .find({ hidden: { $ne: true }, deleted: { $ne: true } }, { projection, maxTimeMS: 3_000 })
      .sort({ 'reactions.❤️': -1, createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map(toPublicEntry);
  }

  if (before) {
    // Pinned entries only ride along on page 1, so later pages skip them
    const docs = await collection
      .find({ hidden: { $ne: true }, deleted: { $ne: true }, pinned: { $ne: true }, createdAt: { $lt: new Date(before) } }, { projection, maxTimeMS: 3_000 })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map(toPublicEntry);
  }

  const docs = await collection
    .find({ hidden: { $ne: true }, deleted: { $ne: true } }, { projection, maxTimeMS: 3_000 })
    .sort({ pinned: -1, createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map(toPublicEntry);
}

// K30: three reports (one per device — the button dedupes locally) hide the
// entry until an admin reviews it. A pinned entry is admin-curated, so
// reports never hide it.
const REPORTS_TO_HIDE = 3;

export async function reportGuestbookEntry(id: string): Promise<'ok' | 'hidden' | 'missing'> {
  if (!ObjectId.isValid(id)) return 'missing';
  const collection = await guestbookCollection();
  const updated = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $inc: { reports: 1 } },
    { returnDocument: 'after', maxTimeMS: 3_000 },
  );
  if (!updated) return 'missing';
  if ((updated.reports ?? 0) >= REPORTS_TO_HIDE && !updated.pinned) {
    await collection.updateOne({ _id: updated._id }, { $set: { hidden: true } }, { maxTimeMS: 3_000 });
    return 'hidden';
  }
  return 'ok';
}

export async function setGuestbookPinned(id: string, pinned: boolean): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await guestbookCollection();
  const { matchedCount } = await collection.updateOne({ _id: new ObjectId(id) }, { $set: { pinned } }, { maxTimeMS: 3_000 });
  return matchedCount === 1;
}

// Caller must validate `reaction` against a whitelist before calling —
// it is used as a Mongo update path. M46: the (entry, ip-hash, day) unique
// index enforces one reaction per entry per visitor-day, not the client.
export async function reactToGuestbookEntry(
  id: string,
  reaction: string,
  ipHash?: string,
): Promise<'ok' | 'duplicate' | 'missing'> {
  if (!ObjectId.isValid(id)) return 'missing';
  if (ipHash) {
    const day = new Date().toISOString().slice(0, 10);
    try {
      await (await guestbookReactionsCollection()).insertOne({ entryId: id, ip: ipHash, day }, { maxTimeMS: 3_000 });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return 'duplicate';
      // dedupe store hiccup — count the reaction rather than losing it
    }
  }
  const collection = await guestbookCollection();
  const { matchedCount } = await collection.updateOne(
    { _id: new ObjectId(id), deleted: { $ne: true } },
    { $inc: { [`reactions.${reaction}`]: 1 } },
    { maxTimeMS: 3_000 }
  );
  return matchedCount === 1 ? 'ok' : 'missing';
}

// M40: returns the new id so the client can remember it for edit/delete
export async function addGuestbookEntry(
  message: string,
  ip?: string,
  userAgent?: string,
  ownerHash?: string,
  flags?: { hidden?: boolean; spam?: { score: number; reasons: string[] } },
): Promise<string> {
  const collection = await guestbookCollection();
  // Store a hash, not the raw IP: same visitor correlates for moderation, no PII kept
  const hashedIp = ip ? hashIp(ip) : undefined;
  const { insertedId } = await collection.insertOne(
    {
      message,
      ip: hashedIp,
      userAgent,
      ownerHash,
      createdAt: new Date(),
      // H4: a held post carries the score that held it; a clean one stays lean
      ...(flags?.hidden ? { hidden: true, spam: flags.spam } : {}),
    },
    { maxTimeMS: 3_000 },
  );
  return insertedId.toString();
}

export interface GuestbookAdminEntry {
  id: string;
  message: string;
  createdAt: Date;
  userAgent?: string;
  pinned?: boolean;
  reports?: number;
  hidden?: boolean;
  ipHash?: string; // M47: needed to ban; never leaves the admin panel
  reply?: { message: string; at: Date };
  editedAt?: Date;
  deleted?: boolean;
  history?: { message: string; at: Date }[];
  spam?: { score: number; reasons: string[] }; // H4: the queue shows why
}

// Admin-only view: includes the internal id (for moderation deletes),
// user-agent and the hashed IP (temporary bans are keyed on it).
export async function getGuestbookAdminEntries(limit = 100): Promise<GuestbookAdminEntry[]> {
  const collection = await guestbookCollection();
  const docs = await collection.find({}, { maxTimeMS: 3_000 }).sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map((d) => ({
    id: d._id.toString(),
    message: d.message,
    createdAt: d.createdAt,
    userAgent: d.userAgent,
    pinned: d.pinned,
    reports: d.reports,
    hidden: d.hidden,
    ipHash: d.ip,
    reply: d.reply,
    editedAt: d.editedAt,
    deleted: d.deleted,
    history: d.history,
    spam: d.spam,
  }));
}

export async function deleteGuestbookEntry(id: string): Promise<boolean> {
  const collection = await guestbookCollection();
  const { deletedCount } = await collection.deleteOne({ _id: new ObjectId(id) }, { maxTimeMS: 3_000 });
  return deletedCount === 1;
}

// M40/M41: author-side ownership — a soft delete and a five-minute edit
// window, both keyed on the hashed device token sent with the original POST.
export const EDIT_WINDOW_MS = 5 * 60 * 1000;

// H5: everything the server holds that belongs to one device token — read
// straight from the wall's own rows, deleted flag included so the visitor can
// see what they have already removed.
export interface OwnGuestbookEntry {
  id: string;
  message: string;
  createdAt: Date;
  hidden?: boolean;
  deleted?: boolean;
  reactions?: Record<string, number>;
}

export async function getGuestbookOwnEntries(ownerHash: string): Promise<OwnGuestbookEntry[]> {
  const collection = await guestbookCollection();
  const docs = await collection.find({ ownerHash }, { maxTimeMS: 3_000 }).sort({ createdAt: 1 }).toArray();
  return docs.map((d) => ({
    id: d._id.toString(),
    message: d.message,
    createdAt: d.createdAt,
    hidden: d.hidden,
    deleted: d.deleted,
    reactions: d.reactions,
  }));
}

// H5: the same soft delete as the single-entry one, applied to every live
// entry the token owns. Returns how many it removed.
export async function deleteGuestbookOwnEntries(ownerHash: string): Promise<number> {
  const collection = await guestbookCollection();
  const { modifiedCount } = await collection.updateMany(
    { ownerHash, deleted: { $ne: true } },
    { $set: { deleted: true, deletedAt: new Date(), deletedBy: 'author' } },
    { maxTimeMS: 3_000 },
  );
  return modifiedCount;
}

export async function deleteGuestbookOwnEntry(id: string, ownerHash: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await guestbookCollection();
  const { matchedCount } = await collection.updateOne(
    { _id: new ObjectId(id), ownerHash, deleted: { $ne: true } },
    { $set: { deleted: true, deletedAt: new Date(), deletedBy: 'author' } },
    { maxTimeMS: 3_000 },
  );
  return matchedCount === 1;
}

export async function editGuestbookOwnEntry(
  id: string,
  ownerHash: string,
  message: string,
): Promise<'ok' | 'missing' | 'expired'> {
  if (!ObjectId.isValid(id)) return 'missing';
  const collection = await guestbookCollection();
  const entry = await collection.findOne(
    { _id: new ObjectId(id), ownerHash, deleted: { $ne: true } },
    { maxTimeMS: 3_000 },
  );
  if (!entry) return 'missing';
  if (Date.now() - entry.createdAt.getTime() > EDIT_WINDOW_MS) return 'expired';
  // Keep the last three versions; the edit is stamped so the wall says "edited"
  const history = [...(entry.history ?? []), { message: entry.message, at: new Date() }].slice(-3);
  await collection.updateOne(
    { _id: entry._id },
    { $set: { message, editedAt: new Date(), history } },
    { maxTimeMS: 3_000 },
  );
  return 'ok';
}

// M43: one reply per entry, written from the admin panel; null clears it.
export async function setGuestbookReply(id: string, message: string | null): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const collection = await guestbookCollection();
  const { matchedCount } = await collection.updateOne(
    { _id: new ObjectId(id) },
    message ? { $set: { reply: { message, at: new Date() } } } : { $unset: { reply: '' } },
    { maxTimeMS: 3_000 },
  );
  return matchedCount === 1;
}

// M47: hide / unhide, one id or a bulk selection from the moderation panel
export async function setGuestbookHidden(ids: string[], hidden: boolean): Promise<number> {
  const valid = ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  if (valid.length === 0) return 0;
  const collection = await guestbookCollection();
  const { modifiedCount } = await collection.updateMany(
    { _id: { $in: valid } },
    { $set: { hidden } },
    { maxTimeMS: 3_000 },
  );
  return modifiedCount;
}

// ---------- M47: temporary IP-hash bans ----------

// The TTL index on `until` expires the row on its own once the ban lapses.
export async function banGuestbookIpHash(ipHash: string, until: Date): Promise<void> {
  await (await guestbookBansCollection()).updateOne(
    { ip: ipHash },
    { $set: { ip: ipHash, until, createdAt: new Date() } },
    { upsert: true, maxTimeMS: 3_000 },
  );
}

export async function unbanGuestbookIpHash(ipHash: string): Promise<void> {
  await (await guestbookBansCollection()).deleteOne({ ip: ipHash }, { maxTimeMS: 3_000 });
}

export async function isGuestbookIpHashBanned(ipHash: string): Promise<boolean> {
  try {
    const row = await (await guestbookBansCollection()).findOne(
      { ip: ipHash, until: { $gt: new Date() } },
      { maxTimeMS: 3_000 },
    );
    return Boolean(row);
  } catch {
    return false; // DB hiccup — fail open, same as the rate limiter
  }
}
