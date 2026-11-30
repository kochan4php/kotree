'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { toast } from '@/lib/toast';
import { Download, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { AuditSection } from './sections/audit-section';
import { ErrorsSection } from './sections/errors-section';
import { GuestbookSection } from './sections/guestbook-section';
import { PollSection } from './sections/poll-section';
import { SectionSkeleton } from './sections/section-skeleton';
import { SessionsSection } from './sections/sessions-section';
import { StatsSection } from './sections/stats-section';
import { WebmentionsSection } from './sections/webmentions-section';
import { downloadBlob, iconButton, readCsrfCookie } from './sections/helpers';
import type { Overview, SessionRow, UpdateOverview } from './sections/types';

export default function AdminDashboard() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [probeDone, setProbeDone] = useState(false);
  // M60: the second factor — only surfaced when the server asks for it
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  // M61: the revocable session registry
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);

  // A session cookie may still be live from a previous visit: try it silently
  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setOverview(data as Overview);
        setAuthed(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setProbeDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Cookie-authenticated: no token ever travels from the client.
  // M27: the two halves load in parallel and each one lands in its own
  // panels — a slow moderation query no longer blocks the click stats.
  const refresh = useCallback(async () => {
    setIsLoading(true);
    const loadPart = async (section: 'stats' | 'moderation') => {
      const res = await fetch(`/api/admin/overview?section=${section}`);
      if (res.status === 503) throw new Error('Admin is not configured — set ADMIN_TOKEN in the environment.');
      if (res.status === 401) throw new Error('Session expired — sign in again.');
      if (!res.ok) throw new Error(`Failed to load (${res.status})`);
      const part = (await res.json()) as Partial<Overview>;
      setOverview((prev) => ({ ...(prev ?? {}), ...part }) as Overview);
      setAuthed(true);
    };
    try {
      await Promise.all([loadPart('stats'), loadPart('moderation')]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load');
      setAuthed(false);
      setOverview(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim() || isLoading) return;
    setIsLoading(true);
    try {
      // Exchange the token (+ 2FA code, when on) for an HttpOnly session (R6/M60)
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim(), code: code.trim() }),
      });
      if (res.status === 503) throw new Error('Admin is not configured — set ADMIN_TOKEN in the environment.');
      if (res.status === 429) throw new Error('Too many attempts — wait a minute and try again.');
      if (res.status === 401) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (data?.error === 'totp_required') {
          setNeedsCode(true);
          throw new Error('Enter the 2FA code to continue.');
        }
        if (data?.error === 'totp_invalid') throw new Error('Invalid 2FA code.');
        throw new Error('Wrong token.');
      }
      if (!res.ok) throw new Error(`Failed to sign in (${res.status})`);
      setToken('');
      setCode('');
      setNeedsCode(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to sign in');
      setAuthed(false);
      setOverview(null);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    // Clear the UI immediately, drop the server session in the background
    void fetch('/api/admin/session', {
      method: 'DELETE',
      headers: { 'x-csrf-token': readCsrfCookie() },
    }).catch(() => {});
    setToken('');
    setAuthed(false);
    setOverview(null);
  };

  // M61: the registry follows the sign-in state
  const loadSessions = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/sessions');
      if (!res.ok) throw new Error(`Failed to load sessions (${res.status})`);
      const data = (await res.json()) as { sessions: SessionRow[] };
      setSessions(data.sessions);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load sessions');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loadSessions awaits the fetch before setState
    if (authed) void loadSessions();
  }, [authed, loadSessions]);

  const revokeSession = async (row: SessionRow) => {
    try {
      const res = await fetch('/api/admin/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ id: row.id }),
      });
      if (!res.ok) throw new Error(`Revoke failed (${res.status})`);
      if (row.current) {
        // Revoking yourself is a logout with extra steps
        toast.success('Session revoked — signing out');
        setAuthed(false);
        setOverview(null);
        return;
      }
      toast.success('Session revoked');
      setSessions((prev) => (prev ? prev.filter((session) => session.id !== row.id) : prev));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Revoke failed');
    }
  };

  const updateOverview: UpdateOverview = (updater) => {
    setOverview((prev) => (prev ? updater(prev) : prev));
  };

  const exportJson = async () => {
    try {
      const res = await fetch('/api/admin/export');
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      downloadBlob(await res.blob(), `kotree-backup-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    }
  };

  return (
    <main id="main" tabIndex={-1} className="min-h-screen p-4 pt-[calc(4.75rem+env(safe-area-inset-top))] md:mt-2 focus:outline-none">
      <div className="relative max-w-2xl md:max-w-3xl mx-auto space-y-3">
        <Card className="fluid-glass">
          <div className="liquid-gradient"></div>
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-accent-ink" />
              <h1 className="text-xl font-black tracking-tight text-foreground">Admin</h1>
            </div>

            {!probeDone ? null : !authed ? (
              <form onSubmit={handleConnect} className="space-y-2">
                <div className="flex gap-2">
                  <label htmlFor="admin-token" className="sr-only">
                    Admin token
                  </label>
                  <input
                    id="admin-token"
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Admin token"
                    autoComplete="current-password"
                    className="flex-1 rounded-lg border-[3px] border-foreground bg-card px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground shadow-[2px_2px_0_0_var(--foreground)] focus:outline-none focus:shadow-[4px_4px_0_0_var(--foreground)] transition-shadow"
                  />
                  <button
                    type="submit"
                    disabled={!token.trim() || isLoading || (needsCode && !code.trim())}
                    className="rounded-lg bg-accent border-[3px] border-foreground px-4 py-2 text-sm font-bold text-accent-foreground shadow-[3px_3px_0_0_var(--foreground)] hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--foreground)] active:translate-y-0.5 active:shadow-[1px_1px_0_0_var(--foreground)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    {isLoading ? 'Checking…' : 'Connect'}
                  </button>
                </div>
                {needsCode && (
                  <div>
                    <label htmlFor="admin-code" className="sr-only">
                      2FA code
                    </label>
                    <input
                      id="admin-code"
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="2FA code"
                      autoComplete="one-time-code"
                      inputMode="text"
                      className="w-full rounded-lg border-[3px] border-foreground bg-card px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground shadow-[2px_2px_0_0_var(--foreground)] focus:outline-none focus:shadow-[4px_4px_0_0_var(--foreground)] transition-shadow"
                    />
                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                      Two-factor is on — enter the code from your authenticator, or a recovery code.
                    </p>
                  </div>
                )}
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground font-medium">Connected.</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={exportJson}
                    aria-label="Export JSON backup"
                    title="Export JSON backup"
                    className={iconButton}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={refresh} disabled={isLoading} aria-label="Refresh data" className={iconButton}>
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={logout} aria-label="Log out" className={iconButton}>
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>

        {authed && overview?.loginAlert && (
          <div
            role="alert"
            className="rounded-lg border-[3px] border-foreground bg-amber-300 px-4 py-3 shadow-[4px_4px_0_0_var(--foreground)]"
          >
            <p className="text-sm font-black uppercase tracking-wide text-[#14110f]">
              {overview.loginAlert} failed sign-ins in the last 24 hours
            </p>
            <p className="mt-1 text-xs font-medium text-[#14110f]">
              If that was not you, change ADMIN_TOKEN and the recovery codes, then revoke the sessions below.
            </p>
          </div>
        )}

        <StatsSection authed={authed} overview={overview} />

        {authed && overview?.guestbook === undefined && <SectionSkeleton label="Loading moderation panels" />}
        {authed && overview?.guestbook !== undefined && (
          <>
            <AuditSection entries={overview.audit} events={overview.auditEvents} />
            <SessionsSection
              sessions={sessions}
              onRefresh={() => void loadSessions()}
              onRevoke={(row) => void revokeSession(row)}
            />
            <WebmentionsSection mentions={overview.webmentions ?? []} onUpdate={updateOverview} />
            <GuestbookSection entries={overview.guestbook} onUpdate={updateOverview} />
            <PollSection poll={overview.poll} onRefresh={refresh} />
            <ErrorsSection errors={overview.errors} onUpdate={updateOverview} />
          </>
        )}
      </div>
    </main>
  );
}
