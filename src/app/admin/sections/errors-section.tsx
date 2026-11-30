'use client';

import { Bug, Check } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Panel, iconButton, readCsrfCookie } from './helpers';
import type { Overview, UpdateOverview } from './types';

export function ErrorsSection({ errors, onUpdate }: { errors: Overview['errors']; onUpdate: UpdateOverview }) {
  // K7: hide an error report once it is fixed
  const resolveError = async (id: string) => {
    try {
      const res = await fetch('/api/admin/errors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ id, resolved: true }),
      });
      if (!res.ok) throw new Error(`Resolve failed (${res.status})`);
      onUpdate((prev) => ({ ...prev, errors: prev.errors.filter((entry) => entry.id !== id) }));
      toast.success('Error marked as resolved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Resolve failed');
    }
  };

  return (
    <Panel title="Recent client errors" icon={<Bug className="w-5 h-5 text-accent-ink" />}>
      {errors.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No errors reported. Nice.</p>
      ) : (
        <ul className="space-y-2">
          {errors.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start gap-3 rounded-lg border-2 border-foreground bg-secondary p-3 shadow-[2px_2px_0_0_var(--foreground)]"
            >
              <div className="min-w-0 flex-1">
                <p className="break-all font-mono text-xs text-foreground">{entry.message}</p>
                <p className="mt-1 text-[10px] font-medium text-muted-foreground">
                  {entry.source} · {new Date(entry.lastSeenAt ?? entry.createdAt).toLocaleString()}
                  {entry.url ? ` · ${entry.url}` : ''}
                  {entry.count > 1 ? ` · seen ${entry.count}×` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => resolveError(entry.id)}
                aria-label="Mark as resolved"
                title="Mark as resolved"
                className={iconButton}
              >
                <Check className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
