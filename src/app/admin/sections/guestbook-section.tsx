'use client';

import { useState } from 'react';
import { Ban, Eye, EyeOff, FileDown, Pin, PinOff, Reply, Search, Trash2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { decryptMessage } from '@/components/guestbook/obfuscation';
import InlineMarkdown from '@/components/content/inline-markdown';
import { Badge, Panel, downloadBlob, iconButton, readCsrfCookie, secondaryButton } from './helpers';
import type { Overview, UpdateOverview } from './types';

export function GuestbookSection({ entries, onUpdate }: { entries: Overview['guestbook']; onUpdate: UpdateOverview }) {
  const [filter, setFilter] = useState('');
  // M47: report queue — reported first, hidden-only, or everything
  const [modFilter, setModFilter] = useState<'all' | 'reported' | 'hidden'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // M47: decrypted, markdown-lite preview for one entry at a time
  const [previewId, setPreviewId] = useState<string | null>(null);
  // M43: which entry's reply box is open, and its draft text
  const [replyId, setReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const removeEntry = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/guestbook?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-csrf-token': readCsrfCookie() },
      });
      if (!res.ok) throw new Error(`Delete failed (${res.status})`);
      onUpdate((prev) => ({ ...prev, guestbook: prev.guestbook.filter((entry) => entry.id !== id) }));
      toast.success('Entry deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  // K30: feature an entry on the wall (or take it down again)
  const togglePin = async (id: string, pinned: boolean) => {
    try {
      const res = await fetch('/api/admin/guestbook', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ id, pinned }),
      });
      if (!res.ok) throw new Error(`Pin failed (${res.status})`);
      onUpdate((prev) => ({
        ...prev,
        guestbook: prev.guestbook.map((entry) => (entry.id === id ? { ...entry, pinned } : entry)),
      }));
      toast.success(pinned ? 'Entry pinned to the top' : 'Entry unpinned');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Pin failed');
    }
  };

  // M47: hide / unhide — one entry or the whole bulk selection
  const setHidden = async (ids: string[], hidden: boolean) => {
    try {
      const res = await fetch('/api/admin/guestbook', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ ids, hidden }),
      });
      if (!res.ok) throw new Error(`Update failed (${res.status})`);
      const idSet = new Set(ids);
      onUpdate((prev) => ({
        ...prev,
        guestbook: prev.guestbook.map((entry) => (idSet.has(entry.id) ? { ...entry, hidden } : entry)),
      }));
      setSelected(new Set());
      toast.success(hidden ? 'Hidden from the wall' : 'Visible again');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // M43: send (or clear) a reply under an entry
  const sendReply = async (id: string) => {
    try {
      const res = await fetch('/api/admin/guestbook', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ id, reply: replyText }),
      });
      if (!res.ok) throw new Error(`Reply failed (${res.status})`);
      const trimmed = replyText.trim();
      onUpdate((prev) => ({
        ...prev,
        guestbook: prev.guestbook.map((entry) =>
          entry.id === id ? { ...entry, reply: trimmed ? { message: trimmed, at: new Date().toISOString() } : undefined } : entry,
        ),
      }));
      setReplyId(null);
      setReplyText('');
      toast.success(trimmed ? 'Reply posted' : 'Reply cleared');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reply failed');
    }
  };

  // M47: temporary 24h ban keyed on the hashed IP (it expires on its own)
  const setBan = async (ipHash: string) => {
    try {
      const res = await fetch('/api/admin/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ ipHash, action: 'ban' }),
      });
      if (!res.ok) throw new Error(`Ban failed (${res.status})`);
      toast.success('Banned for 24 hours');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ban failed');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['id', 'createdAt', 'message', 'userAgent'],
      ...entries.map((entry) => [entry.id, entry.createdAt, entry.message, entry.userAgent ?? '']),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'kotree-guestbook.csv');
  };

  const query = filter.trim().toLowerCase();
  const filteredEntries = entries
    .filter((entry) => !query || entry.message.toLowerCase().includes(query))
    .filter((entry) => {
      // M47: moderation queue — reported first, or hidden only
      if (modFilter === 'reported') return (entry.reports ?? 0) > 0;
      if (modFilter === 'hidden') return Boolean(entry.hidden);
      return true;
    })
    .sort((a, b) => (modFilter === 'reported' ? (b.reports ?? 0) - (a.reports ?? 0) : 0));

  return (
    <Panel
      title="Guestbook moderation"
      gap={4}
      action={
        <button type="button" onClick={exportCsv} className={secondaryButton}>
          <FileDown className="w-3.5 h-3.5" />
          Export CSV
        </button>
      }
    >
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter entries…"
          aria-label="Filter guestbook"
          className="w-full rounded-lg border-2 border-foreground bg-card pl-9 pr-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:shadow-[2px_2px_0_0_var(--foreground)] transition-shadow"
        />
      </div>

        {/* M47: queue chips + bulk actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {([['all', 'All'], ['reported', 'Reported'], ['hidden', 'Hidden']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setModFilter(value)}
              aria-pressed={modFilter === value}
              className={`rounded-lg border-2 border-foreground px-2.5 py-1 text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0_0_var(--foreground)] transition-all cursor-pointer active:translate-y-0.5 active:shadow-none ${
                modFilter === value ? 'bg-accent text-accent-foreground' : 'bg-card text-foreground hover:bg-secondary'
              }`}
            >
              {label}
            </button>
          ))}
          {selected.size > 0 && (
            <>
              <button
                type="button"
                onClick={() => setHidden([...selected], true)}
                className="rounded-lg border-2 border-foreground bg-red-300 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#14110f] shadow-[2px_2px_0_0_var(--foreground)] cursor-pointer active:translate-y-0.5 active:shadow-none"
              >
                Hide selected ({selected.size})
              </button>
              <button
                type="button"
                onClick={() => setHidden([...selected], false)}
                className="rounded-lg border-2 border-foreground bg-card px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-foreground shadow-[2px_2px_0_0_var(--foreground)] cursor-pointer active:translate-y-0.5 active:shadow-none"
              >
                Unhide selected ({selected.size})
              </button>
            </>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No entries yet.</p>
        ) : filteredEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            {query ? `No entries match “${filter.trim()}”.` : 'Nothing in this queue.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {filteredEntries.map((entry) => (
              <li
                key={entry.id}
                id={`gb-${entry.id}`}
                className="flex items-start gap-3 rounded-lg border-2 border-foreground bg-secondary p-3 shadow-[2px_2px_0_0_var(--foreground)] target:ring-4 target:ring-accent"
              >
                <input
                  type="checkbox"
                  checked={selected.has(entry.id)}
                  onChange={() => toggleSelected(entry.id)}
                  aria-label="Select entry"
                  className="mt-1 w-4 h-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <p
                    className={`text-xs font-mono break-all ${
                      entry.deleted ? 'line-through text-muted-foreground' : 'text-foreground'
                    }`}
                  >
                    {previewId === entry.id ? <InlineMarkdown text={decryptMessage(entry.message)} /> : entry.message}
                  </p>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    {new Date(entry.createdAt).toLocaleString()}
                    {entry.userAgent ? ` · ${entry.userAgent.slice(0, 60)}` : ''}
                    {entry.ipHash ? ` · ip ${entry.ipHash.slice(0, 8)}…` : ''}
                  </p>
                  {(entry.pinned || entry.hidden || entry.deleted || entry.editedAt || entry.spam || (entry.reports ?? 0) > 0 || entry.reply) && (
                    <p className="flex flex-wrap items-center gap-1.5">
                      {entry.pinned && <Badge tone="yellow">pinned</Badge>}
                      {entry.hidden && <Badge tone="red">hidden</Badge>}
                      {entry.spam && (
                        <Badge tone="orange" title={entry.spam.reasons.join('; ')}>
                          held: spam {entry.spam.score}
                        </Badge>
                      )}
                      {entry.deleted && <Badge tone="redSoft">deleted</Badge>}
                      {entry.editedAt && (
                        <Badge tone="muted">edited{entry.history?.length ? ` ×${entry.history.length}` : ''}</Badge>
                      )}
                      {(entry.reports ?? 0) > 0 && (
                        <span className="font-mono text-[10px] font-bold text-destructive">
                          {entry.reports} report{entry.reports === 1 ? '' : 's'}
                        </span>
                      )}
                      {entry.reply && <span className="font-mono text-[10px] font-bold text-accent-ink">replied</span>}
                    </p>
                  )}
                  {entry.reply && previewId !== entry.id && (
                    <p className="border-l-2 border-accent-ink pl-2 text-[11px] text-foreground/90">
                      <InlineMarkdown text={entry.reply.message} />
                    </p>
                  )}
                  {replyId === entry.id && (
                    <form
                      className="flex gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void sendReply(entry.id);
                      }}
                    >
                      <input
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value.substring(0, 200))}
                        placeholder="Reply as Kochan…"
                        aria-label="Reply text"
                        className="min-w-0 flex-1 rounded border-2 border-foreground bg-card px-2 py-1 text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded border-2 border-foreground bg-accent px-2 py-1 text-[10px] font-black uppercase text-accent-foreground cursor-pointer active:translate-y-0.5"
                      >
                        Send
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyId(null)}
                        className="rounded border-2 border-foreground bg-card px-2 py-1 text-[10px] font-black uppercase text-foreground cursor-pointer active:translate-y-0.5"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyId(replyId === entry.id ? null : entry.id);
                      setReplyText(entry.reply?.message ?? '');
                    }}
                    aria-label={entry.reply ? 'Edit reply' : 'Reply to entry'}
                    title="Reply"
                    className={iconButton}
                  >
                    <Reply className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewId(previewId === entry.id ? null : entry.id)}
                    aria-label="Preview formatted text"
                    title="Preview formatting"
                    aria-pressed={previewId === entry.id}
                    className={iconButton}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHidden([entry.id], !entry.hidden)}
                    aria-label={entry.hidden ? 'Unhide entry' : 'Hide entry'}
                    title={entry.hidden ? 'Unhide entry' : 'Hide entry'}
                    className={
                      entry.hidden
                        ? 'inline-flex items-center justify-center rounded-lg border-2 border-foreground bg-red-300 p-1.5 text-[#14110f] shadow-[2px_2px_0_0_var(--foreground)] cursor-pointer active:translate-y-0.5 active:shadow-none transition-all'
                        : iconButton
                    }
                  >
                    <EyeOff className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePin(entry.id, !entry.pinned)}
                    aria-label={entry.pinned ? 'Unpin entry' : 'Pin entry'}
                    title={entry.pinned ? 'Unpin entry' : 'Pin entry'}
                    className={iconButton}
                  >
                    {entry.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                  </button>
                  {entry.ipHash && (
                    <button
                      type="button"
                      onClick={() => setBan(entry.ipHash ?? '')}
                      aria-label="Ban visitor for 24 hours"
                      title="Ban visitor (24h)"
                      className={iconButton}
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.id)}
                    aria-label="Delete entry"
                    className={iconButton}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </Panel>
  );
}
