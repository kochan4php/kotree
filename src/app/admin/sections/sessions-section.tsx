'use client';

import { RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge, Panel, iconButton } from './helpers';
import type { SessionRow } from './types';

export function SessionsSection({
  sessions,
  onRefresh,
  onRevoke,
}: {
  sessions: SessionRow[] | null;
  onRefresh: () => void;
  onRevoke: (row: SessionRow) => void;
}) {
  return (
    <Panel
      title="Active sessions"
      icon={<ShieldCheck className="w-5 h-5 text-accent-ink" />}
      action={
        <button type="button" onClick={onRefresh} aria-label="Refresh sessions" className={iconButton}>
          <RefreshCw className="w-4 h-4" />
        </button>
      }
    >
      {sessions === null ? (
        <p className="text-sm text-muted-foreground italic">Loading sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No browser sessions — signed in with a token only.</p>
      ) : (
        <ul className="space-y-1.5">
          {sessions.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-foreground bg-secondary px-3 py-1.5 shadow-[2px_2px_0_0_var(--foreground)]"
            >
              <span className="font-mono text-[10px] font-bold text-foreground">{row.id}…</span>
              {row.current && <Badge tone="green">this device</Badge>}
              {row.bound && <Badge tone="neutral">browser-bound</Badge>}
              <span className="font-mono text-[10px] text-muted-foreground">
                seen {new Date(row.lastSeenAt).toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => onRevoke(row)}
                className="ml-auto rounded-lg border-2 border-foreground bg-card px-2 py-0.5 text-[11px] font-bold text-foreground shadow-[2px_2px_0_0_var(--foreground)] hover:bg-accent hover:text-accent-foreground active:translate-y-0.5 active:shadow-none transition-all"
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
