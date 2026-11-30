'use client';

import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Panel, readCsrfCookie } from './helpers';
import type { Overview } from './types';

export function PollSection({ poll, onRefresh }: { poll: Overview['poll']; onRefresh: () => Promise<void> }) {
  // M44: poll draft
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('');
  const [pollBusy, setPollBusy] = useState(false);

  // M44: start the next question (this closes the previous one)
  const createPoll = async () => {
    if (pollBusy) return;
    setPollBusy(true);
    try {
      const options = pollOptions.split(',').map((option) => option.trim()).filter(Boolean);
      const res = await fetch('/api/admin/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': readCsrfCookie() },
        body: JSON.stringify({ question: pollQuestion, options }),
      });
      if (!res.ok) throw new Error(`Create failed (${res.status})`);
      toast.success('Question is live');
      setPollQuestion('');
      setPollOptions('');
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setPollBusy(false);
    }
  };

  const closePoll = async () => {
    if (pollBusy) return;
    setPollBusy(true);
    try {
      const res = await fetch('/api/admin/poll', {
        method: 'DELETE',
        headers: { 'x-csrf-token': readCsrfCookie() },
      });
      if (!res.ok) throw new Error(`Close failed (${res.status})`);
      toast.success('Poll closed');
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Close failed');
    } finally {
      setPollBusy(false);
    }
  };

  return (
    // M44: start, watch or close the question of the day
    <Panel title="Question of the day" icon={<BarChart3 className="w-5 h-5 text-accent-ink" />}>
      {poll ? (
        <>
          <p className="text-sm font-bold text-foreground">{poll.question}</p>
          <ul className="space-y-1">
            {poll.options.map((option) => (
              <li key={option.label} className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                <span>{option.label}</span>
                <span>
                  {option.count} vote{option.count === 1 ? '' : 's'}
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={closePoll}
            disabled={pollBusy}
            className="rounded-lg border-2 border-foreground bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-[2px_2px_0_0_var(--foreground)] hover:bg-accent hover:text-accent-foreground active:translate-y-0.5 active:shadow-none disabled:opacity-50 transition-all cursor-pointer"
          >
            Close poll
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void createPoll();
          }}
          className="space-y-2"
        >
          <input
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value.substring(0, 140))}
            placeholder="Question…"
            aria-label="Poll question"
            className="w-full rounded-lg border-2 border-foreground bg-card px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <input
            value={pollOptions}
            onChange={(e) => setPollOptions(e.target.value.substring(0, 200))}
            placeholder="Option A, Option B, Option C (2–5, comma separated)"
            aria-label="Poll options"
            className="w-full rounded-lg border-2 border-foreground bg-card px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="submit"
            disabled={
              pollBusy ||
              pollQuestion.trim().length < 3 ||
              pollOptions.split(',').filter((option) => option.trim()).length < 2
            }
            className="rounded-lg bg-accent border-[3px] border-foreground px-4 py-2 text-sm font-bold text-accent-foreground shadow-[3px_3px_0_0_var(--foreground)] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            {pollBusy ? 'Creating…' : 'Start poll'}
          </button>
        </form>
      )}
    </Panel>
  );
}
