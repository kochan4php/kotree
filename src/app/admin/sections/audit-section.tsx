'use client';

import { useCallback, useState } from 'react';
import { FileDown, ScrollText } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Badge, Panel, downloadBlob, secondaryButton } from './helpers';
import type { Overview } from './types';

type AuditView = { entries: Overview['audit']; events: string[] };

export function AuditSection({ entries, events }: { entries: Overview['audit']; events?: string[] }) {
  // M67: audit filter — a fetched view wins over the overview's first page
  const [auditEvent, setAuditEvent] = useState('all');
  const [auditView, setAuditView] = useState<AuditView | null>(null);

  // M67: filtered audit pages + the CSV download
  const loadAudit = useCallback(async (event: string) => {
    try {
      const suffix = event && event !== 'all' ? `?event=${encodeURIComponent(event)}` : '';
      const res = await fetch(`/api/admin/audit${suffix}`);
      if (!res.ok) throw new Error(`Failed to load audit (${res.status})`);
      setAuditView((await res.json()) as AuditView);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load audit');
    }
  }, []);

  const exportAuditCsv = async () => {
    try {
      const suffix = auditEvent && auditEvent !== 'all' ? `&event=${encodeURIComponent(auditEvent)}` : '';
      const res = await fetch(`/api/admin/audit?format=csv${suffix}`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      downloadBlob(await res.blob(), 'kotree-audit.csv');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    }
  };

  // M67: the fetched (filtered) view wins over the overview's first page
  const auditEntries = auditView?.entries ?? entries;

  return (
    <Panel
      title="Audit log"
      icon={<ScrollText className="w-5 h-5 text-accent-ink" />}
      inline={
        <>
          <label htmlFor="audit-event" className="sr-only">
            Filter by action
          </label>
          <select
            id="audit-event"
            value={auditEvent}
            onChange={(e) => {
              setAuditEvent(e.target.value);
              void loadAudit(e.target.value);
            }}
            className="rounded-lg border-2 border-foreground bg-card px-2 py-1 text-xs font-bold text-foreground shadow-[2px_2px_0_0_var(--foreground)] focus:outline-none"
          >
            <option value="all">All actions</option>
            {(auditView?.events ?? events ?? []).map((event) => (
              <option key={event} value={event}>
                {event.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </>
      }
      action={
        <button type="button" onClick={exportAuditCsv} className={secondaryButton}>
          <FileDown className="w-3.5 h-3.5" />
          Export audit CSV
        </button>
      }
    >
      {auditEntries.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No activity recorded yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {auditEntries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-foreground bg-secondary px-3 py-1.5 shadow-[2px_2px_0_0_var(--foreground)]"
            >
              <Badge
                tone={
                  entry.event === 'login_failed' || entry.event === 'login_totp_failed'
                    ? 'red'
                    : entry.event === 'login_ok'
                      ? 'green'
                      : 'muted'
                }
              >
                {entry.event.replace(/_/g, ' ')}
              </Badge>
              {entry.detail &&
                (/^[a-f0-9]{24}$/.test(entry.detail) ? (
                  // M67: entry ids jump straight to the moderation row
                  <a
                    href={`#gb-${entry.detail}`}
                    className="font-mono text-[10px] font-bold text-accent-ink underline decoration-dotted"
                  >
                    {entry.detail}
                  </a>
                ) : (
                  <span className="font-mono text-[10px] text-muted-foreground">{entry.detail}</span>
                ))}
              <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                {new Date(entry.at).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
