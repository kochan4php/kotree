import { createHash } from 'crypto';
import { adminRecoveryCollection, adminSessionsCollection, auditCollection, type AuditEntry } from './shared';

// ---------- Admin audit log (K4) ----------

export async function addAudit(event: string, detail?: string, ip?: string): Promise<void> {
  const collection = await auditCollection();
  const ipHash = ip ? createHash('sha256').update(ip).digest('hex').slice(0, 16) : undefined;
  await collection.insertOne({ event, detail, ipHash, at: new Date() }, { maxTimeMS: 3_000 });
}

export async function getAuditLog(limit = 100, event?: string): Promise<AuditEntry[]> {
  const collection = await auditCollection();
  const query = event && event !== 'all' ? { event } : {};
  const docs = await collection.find(query, { maxTimeMS: 3_000 }).sort({ at: -1 }).limit(limit).toArray();
  return docs.map((d) => ({
    id: d._id.toString(),
    event: d.event,
    detail: d.detail,
    ipHash: d.ipHash,
    at: d.at,
  }));
}

// M67: the distinct event names, for the admin filter dropdown
export async function getAuditEvents(): Promise<string[]> {
  const collection = await auditCollection();
  const events = await collection.distinct('event', {}, { maxTimeMS: 3_000 });
  return events.filter((event): event is string => typeof event === 'string').sort();
}

// H8: failed sign-ins are audited already; this is the alerting half — count
// them so the dashboard can shout when a run of them looks like brute force
// rather than a typo.
export async function countAuditSince(event: string, since: Date): Promise<number> {
  try {
    const collection = await auditCollection();
    return await collection.countDocuments({ event, at: { $gte: since } }, { maxTimeMS: 3_000 });
  } catch {
    return 0;
  }
}

// H8: the same count, judged: null unless it crosses LOGIN_ALERT_THRESHOLD
// (five by default) within a day. Both the plain failure and the TOTP failure
// count, because a brute-force run hits them in that order.
export async function loginAlertCount(withinMs = 24 * 60 * 60 * 1000): Promise<number | null> {
  const since = new Date(Date.now() - withinMs);
  const [failed, totpFailed] = await Promise.all([
    countAuditSince('login_failed', since),
    countAuditSince('login_totp_failed', since),
  ]);
  const total = failed + totpFailed;
  const threshold = Number(process.env.LOGIN_ALERT_THRESHOLD ?? 5) || 5;
  return total >= threshold ? total : null;
}

// ---------- Admin sessions (M61) ----------

export interface AdminSession {
  id: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  uaHash?: string;
  revokedAt?: Date | null;
}

export async function createAdminSessionDoc(id: string, expiresAt: Date, uaHash?: string): Promise<void> {
  const collection = await adminSessionsCollection();
  await collection.insertOne({ _id: id, createdAt: new Date(), lastSeenAt: new Date(), expiresAt, uaHash, revokedAt: null }, {
    maxTimeMS: 3_000,
  });
}

// The guard runs on every admin request; a doc lookup is the price of being
// able to revoke sessions. A missing/revoked/expired row means "not live".
export async function isAdminSessionLive(id: string, uaHash?: string): Promise<AdminSession | null> {
  const collection = await adminSessionsCollection();
  const doc = await collection.findOne({ _id: id }, { maxTimeMS: 3_000 });
  if (!doc) return null;
  if (doc.revokedAt) return null;
  const expiresAt = new Date(doc.expiresAt);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < Date.now()) return null;
  if (uaHash !== undefined && doc.uaHash && doc.uaHash !== uaHash) return null;
  return { ...doc, id: doc._id };
}

export async function touchAdminSession(id: string): Promise<void> {
  const collection = await adminSessionsCollection();
  await collection.updateOne({ _id: id }, { $set: { lastSeenAt: new Date() } }, { maxTimeMS: 3_000 });
}

export async function listAdminSessions(): Promise<AdminSession[]> {
  const collection = await adminSessionsCollection();
  const docs = await collection
    .find({ revokedAt: null, expiresAt: { $gt: new Date() } }, { maxTimeMS: 3_000 })
    .sort({ lastSeenAt: -1 })
    .limit(50)
    .toArray();
  return docs.map((doc) => ({ ...doc, id: doc._id }));
}

export async function revokeAdminSession(id: string): Promise<boolean> {
  const collection = await adminSessionsCollection();
  const { matchedCount } = await collection.updateOne(
    { _id: id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { maxTimeMS: 3_000 },
  );
  return matchedCount === 1;
}

// ---------- TOTP recovery codes (M60) ----------
// Single-use by construction: the hash is the _id, so the second insert of the
// same hash fails. Mongo being unreachable fails CLOSED (false) — a recovery
// code must not be reusable just because the ledger blinked.
export async function claimRecoveryCode(hash: string): Promise<boolean> {
  try {
    const collection = await adminRecoveryCollection();
    await collection.insertOne({ _id: hash, at: new Date() }, { maxTimeMS: 3_000 });
    return true;
  } catch {
    return false;
  }
}
