'use client';

import { Check, Inbox, Trash2, X } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Badge, Panel, readCsrfCookie } from './helpers';
import type { Overview, UpdateOverview } from './types';

type Mention = NonNullable<Overview['webmentions']>[number];

export function WebmentionsSection({ mentions, onUpdate }: { mentions: Mention[]; onUpdate: UpdateOverview }) {
  // P13: approve, reject or delete an inbound webmention
  const setMentionStatus = async (id: string, status: Mention['status']) => {
    try {
      const res = await fetch('/api/admin/webmentions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error(`Mention update failed (${res.status})`);
      onUpdate((prev) => ({
        ...prev,
        webmentions: (prev.webmentions ?? []).map((mention) => (mention.id === id ? { ...mention, status } : mention)),
      }));
      toast.success(status === 'approved' ? 'Mention approved' : status === 'rejected' ? 'Mention rejected' : 'Mention returned to pending');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Mention update failed');
    }
  };

  const removeMention = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/webmentions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-csrf-token': readCsrfCookie() },
      });
      if (!res.ok) throw new Error(`Mention delete failed (${res.status})`);
      onUpdate((prev) => ({
        ...prev,
        webmentions: (prev.webmentions ?? []).filter((mention) => mention.id !== id),
      }));
      toast.success('Mention deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Mention delete failed');
    }
  };

  return (
    <Panel
      title="Webmention inbox"
      icon={<Inbox className="w-5 h-5 text-accent-ink" />}
      inline={<Badge tone="neutral">{mentions.filter((mention) => mention.status === 'pending').length} pending</Badge>}
    >
      <p className="text-xs text-muted-foreground">
        An inbound link had to prove it points at a page here before it reached this queue.
      </p>
      {mentions.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No webmentions yet.</p>
      ) : (
        <ul className="space-y-2">
          {mentions.map((mention) => (
            <li key={mention.id} className="rounded-lg border-2 border-foreground bg-secondary p-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={mention.source}
                  target="_blank"
                  rel="nofollow noopener ugc"
                  className="min-w-0 flex-1 truncate text-sm font-bold text-foreground underline decoration-2 underline-offset-2"
                >
                  {mention.title || mention.source}
                </a>
                <Badge
                  tone={
                    mention.status === 'approved' ? 'green' : mention.status === 'rejected' ? 'red' : 'yellow'
                  }
                >
                  {mention.status}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-[10px] text-muted-foreground break-all">
                {mention.author ? `${mention.author} · ` : ''}
                {mention.target}
              </p>
              {mention.excerpt && <p className="mt-1 text-xs text-foreground/90">{mention.excerpt}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void setMentionStatus(mention.id, 'approved')}
                  className="inline-flex items-center gap-1 rounded border-2 border-foreground bg-green-300 px-2 py-1 text-[10px] font-black uppercase text-[#14110f] cursor-pointer active:translate-y-0.5"
                >
                  <Check className="w-3 h-3" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => void setMentionStatus(mention.id, 'rejected')}
                  className="inline-flex items-center gap-1 rounded border-2 border-foreground bg-card px-2 py-1 text-[10px] font-black uppercase text-foreground cursor-pointer active:translate-y-0.5"
                >
                  <X className="w-3 h-3" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => void removeMention(mention.id)}
                  aria-label={`Delete webmention from ${mention.source}`}
                  className="ml-auto inline-flex items-center gap-1 rounded border-2 border-foreground bg-red-300 px-2 py-1 text-[10px] font-black uppercase text-[#14110f] cursor-pointer active:translate-y-0.5"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
