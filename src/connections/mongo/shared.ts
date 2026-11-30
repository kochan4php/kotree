import { MongoClient } from 'mongodb';
import { createHash } from 'crypto';
import type { LinkCounter } from '@/interfaces';

const uri = process.env.MONGODB_URL || 'mongodb://localhost:27017';
let client: MongoClient;
let clientPromise: Promise<MongoClient> | null = null;

// A dead database must fail in seconds, not hold every request for the
// driver's 30-second default. After a failed connect, wait briefly before
// trying again instead of hammering it on every request.
const MONGO_OPTIONS = { serverSelectionTimeoutMS: 2_000, connectTimeoutMS: 2_000 };
const RETRY_AFTER_MS = 5_000;
let retryAt = 0;
let lastError: Error | null = null;

export function getClientPromise(): Promise<MongoClient> {
  if (Date.now() < retryAt) {
    return Promise.reject(lastError ?? new Error('MongoDB unavailable'));
  }

  if (process.env.NODE_ENV === 'development') {
    const globalWithMongo = global as typeof globalThis & {
      _mongoClientPromise?: Promise<MongoClient>;
    };

    if (!globalWithMongo._mongoClientPromise) {
      client = new MongoClient(uri, MONGO_OPTIONS);
      globalWithMongo._mongoClientPromise = connect(client).catch((error) => {
        globalWithMongo._mongoClientPromise = undefined;
        retryAt = Date.now() + RETRY_AFTER_MS;
        lastError = error instanceof Error ? error : new Error(String(error));
        throw error;
      });
    }
    return globalWithMongo._mongoClientPromise;
  }

  if (!clientPromise) {
    client = new MongoClient(uri, MONGO_OPTIONS);
    clientPromise = connect(client).catch((error) => {
      // Reset the cache so a later request can retry after Mongo returns.
      clientPromise = null;
      retryAt = Date.now() + RETRY_AFTER_MS;
      lastError = error instanceof Error ? error : new Error(String(error));
      throw error;
    });
  }
  return clientPromise;
}

function connect(mongo: MongoClient): Promise<MongoClient> {
  return mongo.connect().then((connected) => {
    // Fire-and-forget: index setup must not delay the first request
    void ensureIndexes(connected).catch(() => {});
    return connected;
  });
}

// K5: TTLs keep the operational collections tiny and indexes match the
// queries the app actually runs. Best effort — a failure here never breaks
// requests (the app still works, just without the cleanups).
let indexesPromise: Promise<void> | null = null;
function ensureIndexes(connected: MongoClient): Promise<void> {
  indexesPromise ??= (async () => {
    const db = connected.db('kotreedb');
    const DAY = 86_400;
    await Promise.all([
      db.collection('rate_limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('vitals').createIndex({ createdAt: 1 }, { expireAfterSeconds: 90 * DAY }),
      db.collection('vitals').createIndex({ day: 1, page: 1 }),
      db.collection('page_views').createIndex({ day: 1 }),
      db.collection('audit_log').createIndex({ at: 1 }, { expireAfterSeconds: 180 * DAY }),
      // M61: admin sessions expire themselves; recovery codes (M60) are
      // single-use rows keyed by their hash
      db.collection('admin_sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('client_errors').createIndex({ hash: 1 }),
      db.collection('client_errors').createIndex({ createdAt: 1 }, { expireAfterSeconds: 7 * DAY }),
      db.collection('click_visitors').createIndex({ createdAt: 1 }, { expireAfterSeconds: 35 * DAY }),
      db.collection('guestbook').createIndex({ createdAt: -1 }),
      // M25: the wall's page-1 sort is (pinned, createdAt) — the plain
      // createdAt index cannot serve it, this one covers it exactly
      db.collection('guestbook').createIndex({ pinned: -1, createdAt: -1 }),
      // M46/M47/M44: reaction and vote dedupe keys, and the ban expiry
      db.collection('guestbook_reactions').createIndex({ entryId: 1, ip: 1, day: 1 }, { unique: true }),
      db.collection('guestbook_bans').createIndex({ ip: 1 }, { unique: true }),
      db.collection('guestbook_bans').createIndex({ until: 1 }, { expireAfterSeconds: 0 }),
      db.collection('poll_votes').createIndex({ pollId: 1, ip: 1, day: 1 }, { unique: true }),
      db.collection('daily_clicks').createIndex({ day: 1 }),
      db.collection('link_counter').createIndex({ name: 1 }),
      // M25: leaderboard sort is (score desc, createdAt asc) — cover both
      db.collection('boss_scores').createIndex({ score: -1, createdAt: 1 }),
      // G1: one reactions row per page, counted per kind
      db.collection('reactions').createIndex({ path: 1 }, { unique: true }),
      // P13: one pending/approved row per source+target, and the inbox sort
      db.collection('webmentions').createIndex({ source: 1, target: 1 }, { unique: true }),
      db.collection('webmentions').createIndex({ createdAt: -1 }),
      db.collection('webmentions').createIndex({ status: 1, createdAt: -1 }),
      db.collection('webmentions').createIndex({ target: 1, status: 1, createdAt: -1 }),
    ]);
  })();
  return indexesPromise;
}

// Same hashing the wall uses internally: moderation sees a stable pseudonym,
// never the address itself. Shared by reactions, bans and poll votes.
export const hashIp = (ip: string) => createHash('sha256').update(ip).digest('hex').slice(0, 32);

// ---------- Stored shapes ----------

interface DailyClick {
  day: string;
  name: string;
  count: number;
}

// One click per visitor per link per day: the unique _id makes repeats cheap
// no-ops, so click counts reflect distinct daily visitors. Fails open.
interface VisitorClaim {
  _id: string;
  createdAt: Date;
}

export interface GuestbookEntry {
  message: string;
  createdAt: Date;
  ip?: string;
  userAgent?: string;
  reactions?: Record<string, number>;
  pinned?: boolean; // K30: admin-featured, floats to the top of the wall
  reports?: number; // K30: visitor reports pending review
  hidden?: boolean; // K30: auto-hidden once enough reports pile up
  ownerHash?: string; // M40: sha256 of the device token the sender kept
  deleted?: boolean; // M40: soft-delete — the row stays as its own audit trail
  deletedAt?: Date;
  deletedBy?: 'author';
  editedAt?: Date; // M41: set on every author edit inside the 5-minute window
  history?: { message: string; at: Date }[]; // M41: previous versions (capped)
  reply?: { message: string; at: Date }; // M43: one admin reply per entry
  spam?: { score: number; reasons: string[] }; // H4: why a post was held
}

export interface Webmention {
  source: string;
  target: string;
  title: string;
  author: string;
  excerpt: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
  ipHash?: string;
}

export interface PollDoc {
  question: string;
  options: string[];
  createdAt: Date;
  closedAt?: Date;
}

export interface ClientError {
  id: string;
  message: string;
  source: string;
  stack?: string;
  url?: string;
  count: number;
  resolved: boolean;
  createdAt: Date; // first seen — also the TTL field (7 days)
  lastSeenAt?: Date;
}

interface PageView {
  _id: string;
  day: string;
  path: string;
  count: number;
}

export interface UptimeDay {
  day: string;
  beats: number;
  lastMs: number;
  lastAt: Date;
}

export interface AuditEntry {
  id: string;
  event: string;
  detail?: string;
  ipHash?: string;
  at: Date;
}

// The stored shape: string _id, because the id is our random token, not an
// ObjectId — the collection generic says so once and the filters stay simple.
interface AdminSessionDoc {
  _id: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  uaHash?: string;
  revokedAt?: Date | null;
}

interface RateBucket {
  _id: string;
  count: number;
  expiresAt: Date;
}

export interface VitalSample {
  page: string;
  metric: string;
  value: number;
  rating: 'good' | 'ni' | 'poor';
  day: string;
}

export interface BossScore {
  name: string;
  score: number;
  createdAt: Date;
}

export interface ReactionDoc {
  path: string;
  counts: Record<string, number>;
}

// ---------- Collection accessors: the only Mongo entry points ----------

export const linkCounterCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<LinkCounter>('link_counter'));

export const dailyClicksCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<DailyClick>('daily_clicks'));

export const visitorClaimsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<VisitorClaim>('click_visitors'));

export const guestbookCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<GuestbookEntry>('guestbook'));

export const guestbookReactionsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection('guestbook_reactions'));

export const guestbookBansCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection('guestbook_bans'));

export const webmentionsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<Webmention>('webmentions'));

export const pollsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<PollDoc>('polls'));

export const pollVotesCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection('poll_votes'));

export const clientErrorsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<Omit<ClientError, 'id'>>('client_errors'));

export const pageViewsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<PageView>('page_views'));

export const uptimeCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<UptimeDay>('uptime_beats'));

export const auditCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<Omit<AuditEntry, 'id'>>('audit_log'));

export const adminSessionsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<AdminSessionDoc>('admin_sessions'));

export const adminRecoveryCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<{ _id: string; at: Date }>('admin_recovery'));

export const rateLimitsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<RateBucket>('rate_limits'));

export const vitalsCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<VitalSample & { createdAt: Date }>('vitals'));

export const dailyCountersCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<{ _id: string; count: number }>('daily_counters'));

export const bossScoreCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<BossScore>('boss_scores'));

export const reactionCollection = () =>
  getClientPromise().then((client) => client.db('kotreedb').collection<ReactionDoc>('reactions'));

export async function pingDb(): Promise<boolean> {
  try {
    await (await getClientPromise()).db('kotreedb').command({ ping: 1 }, { timeoutMS: 2_000 });
    return true;
  } catch {
    return false;
  }
}
