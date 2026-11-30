// Facade: callers import from here; the Mongo work lives in ./mongo/*.
export { hashIp, pingDb } from './mongo/shared';
export {
  claimDailyClick,
  getDailyClickCounts,
  getLinkCounts,
  incrementLinkCount,
} from './mongo/links';
export {
  addGuestbookEntry,
  banGuestbookIpHash,
  deleteGuestbookEntry,
  deleteGuestbookOwnEntries,
  deleteGuestbookOwnEntry,
  editGuestbookOwnEntry,
  EDIT_WINDOW_MS,
  getGuestbookAdminEntries,
  getGuestbookEntries,
  getGuestbookOwnEntries,
  isGuestbookIpHashBanned,
  reactToGuestbookEntry,
  reportGuestbookEntry,
  setGuestbookHidden,
  setGuestbookPinned,
  setGuestbookReply,
  unbanGuestbookIpHash,
} from './mongo/guestbook';
export {
  addWebmention,
  deleteWebmention,
  getAdminWebmentions,
  getApprovedWebmentions,
  setWebmentionStatus,
} from './mongo/webmentions';
export { closeActivePoll, createPoll, getActivePoll, getArchivedPolls, votePoll } from './mongo/poll';
export {
  addAudit,
  claimRecoveryCode,
  countAuditSince,
  createAdminSessionDoc,
  getAuditEvents,
  getAuditLog,
  isAdminSessionLive,
  listAdminSessions,
  loginAlertCount,
  revokeAdminSession,
  touchAdminSession,
} from './mongo/admin';
export {
  addClientError,
  getAppErrorCount24h,
  getClientErrors,
  getCspViolationCount24h,
  getPageViews,
  getTopCspViolations,
  getUptimeDays,
  getWorstLcpP75,
  recordHealthBeat,
  recordPageView,
  resolveClientError,
} from './mongo/telemetry';
export { consumeDailyBudget, consumeRateHit } from './mongo/limits';
export { addVitals, getVitalsP75 } from './mongo/vitals';
export { getPublicStats, getYearStats } from './mongo/stats';
export {
  addReaction,
  getBossLeaderboard,
  getReactionCounts,
  submitBossScore,
} from './mongo/engagement';

export type {
  AuditEntry,
  BossScore,
  ClientError,
  ReactionDoc,
  UptimeDay,
  VitalSample,
  Webmention,
  GuestbookEntry,
} from './mongo/shared';
export type {
  GuestbookAdminEntry,
  GuestbookSort,
  OwnGuestbookEntry,
  PublicGuestbookEntry,
} from './mongo/guestbook';
export type { AdminWebmention } from './mongo/webmentions';
export type { PublicPoll } from './mongo/poll';
export type { AdminSession } from './mongo/admin';
export type { CspViolation } from './mongo/telemetry';
export type { VitalAggregate } from './mongo/vitals';
export type { PublicStats, StatsLink, YearStats } from './mongo/stats';
