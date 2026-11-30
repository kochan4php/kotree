export interface Overview {
  totalClicks: number;
  links: { name: string; count: number }[];
  guestbook: {
    id: string;
    message: string;
    createdAt: string;
    userAgent?: string;
    pinned?: boolean;
    reports?: number;
    hidden?: boolean;
    ipHash?: string;
    reply?: { message: string; at: string };
    editedAt?: string;
    deleted?: boolean;
    history?: { message: string; at: string }[];
    // H4: why a post was held for review
    spam?: { score: number; reasons: string[] };
  }[];
  daily: { day: string; count: number }[];
  errors: { id: string; message: string; source: string; url?: string; count: number; createdAt: string; lastSeenAt?: string }[];
  vitals: { page: string; metric: string; p75: number; rating: 'good' | 'ni' | 'poor'; good: number; total: number; weeks?: (number | null)[] }[];
  pageviews: { path: string; count: number }[];
  audit: { id: string; event: string; detail?: string; at: string }[];
  // M67: action types for the audit filter
  auditEvents?: string[];
  // M65: the sharpest slice of the client-error stream
  csp?: { message: string; count: number; lastSeenAt: string }[];
  // M44: the active poll, if one is running
  poll?: { id: string; question: string; options: { label: string; count: number }[]; total: number } | null;
  // H8: the number of failed sign-ins in the last day, when it crossed the
  // alert threshold; null when things are quiet
  loginAlert?: number | null;
  // P13: inbound webmentions, all statuses
  webmentions?: {
    id: string;
    source: string;
    target: string;
    title: string;
    author: string;
    excerpt: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: string;
  }[];
}

// M61: one row in the sessions registry (ids arrive truncated)
export interface SessionRow {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  bound: boolean;
  current: boolean;
}

// Sections patch the shared overview instead of owning a second copy of it.
export type UpdateOverview = (updater: (prev: Overview) => Overview) => void;
