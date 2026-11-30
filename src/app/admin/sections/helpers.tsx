'use client';

import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

export const iconButton =
  'inline-flex items-center justify-center w-9 h-9 rounded-lg border-2 border-foreground bg-card text-foreground shadow-[2px_2px_0_0_var(--foreground)] hover:bg-accent hover:text-accent-foreground active:translate-y-0.5 active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed transition-all';

// The bordered card button the export actions share.
export const secondaryButton =
  'inline-flex items-center gap-1.5 rounded-lg border-2 border-foreground bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-[2px_2px_0_0_var(--foreground)] hover:bg-accent hover:text-accent-foreground active:translate-y-0.5 active:shadow-none transition-all';

// Every admin section is the same glass card with an h2; `inline` sits next to
// the title, `action` is pushed to the right.
export function Panel({
  title,
  icon,
  inline,
  action,
  gap = 3,
  children,
}: {
  title: string;
  icon?: ReactNode;
  inline?: ReactNode;
  action?: ReactNode;
  gap?: 3 | 4;
  children: ReactNode;
}) {
  const space = gap === 4 ? 'space-y-4' : 'space-y-3';
  const bar = action
    ? 'flex flex-wrap items-center justify-between gap-2'
    : 'flex flex-wrap items-center gap-2';
  return (
    <Card className="fluid-glass">
      <div className={`relative z-10 ${space}`}>
        <div className={bar}>
          <div className="flex items-center gap-2">
            {icon}
            <h2 className="text-lg font-bold text-foreground">{title}</h2>
            {inline}
          </div>
          {action}
        </div>
        {children}
      </div>
    </Card>
  );
}

const badgeTone = {
  yellow: 'bg-yellow-200 text-[#14110f]',
  red: 'bg-red-300 text-[#14110f]',
  redSoft: 'bg-red-200 text-[#14110f]',
  orange: 'bg-orange-300 text-[#14110f]',
  green: 'bg-green-300 text-[#14110f]',
  amber: 'bg-amber-300 text-[#14110f]',
  neutral: 'bg-card text-foreground',
  muted: 'bg-secondary text-foreground',
} as const;

export function Badge({
  tone,
  title,
  children,
}: {
  tone: keyof typeof badgeTone;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-block rounded border-2 border-foreground px-1.5 text-[10px] font-black uppercase ${badgeTone[tone]}`}
    >
      {children}
    </span>
  );
}

// Reads the non-HttpOnly CSRF cookie set at login; echoed back in the
// x-csrf-token header on every cookie-authenticated mutation (double submit).
export function readCsrfCookie(): string {
  for (const part of document.cookie.split(';')) {
    const eq = part.indexOf('=');
    if (eq !== -1 && part.slice(0, eq).trim() === 'kotree-csrf') return part.slice(eq + 1);
  }
  return '';
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// M10: tiny four-week p75 sparkline. For every vital a lower number is better,
// so a falling line is green and a rising one red.
export function VitalsTrend({ weeks, metric }: { weeks: (number | null)[]; metric: string }) {
  const known = weeks.filter((week): week is number => week !== null);
  if (known.length < 2) return <span className="font-mono text-muted-foreground">—</span>;
  const min = Math.min(...known);
  const span = Math.max(...known) - min || 1;
  const points = weeks
    .map((week, index) => `${index * 12},${18 - (((week ?? min) - min) / span) * 14}`)
    .join(' ');
  const newest = weeks[weeks.length - 1];
  const improved = newest !== null && newest <= known[0];
  const label = weeks
    .map((week) => (week === null ? '—' : metric === 'CLS' ? week.toFixed(3) : `${Math.round(week)}ms`))
    .join(' → ');
  return (
    <span className="inline-flex items-center gap-1" title={label}>
      <svg viewBox="0 0 36 20" width="36" height="20" aria-hidden="true">
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={improved ? 'text-green-700' : 'text-red-600'}
        />
      </svg>
      <span className={`font-mono text-[10px] font-bold ${improved ? 'text-green-700' : 'text-red-600'}`} aria-hidden="true">
        {improved ? '↓' : '↑'}
      </span>
      <span className="sr-only">
        {improved ? 'trending down' : 'trending up'} over four weeks: {label}
      </span>
    </span>
  );
}

// Hand-rolled SVG trend line (no chart library, per the no-dependency rule)
export function TrendChart({ data }: { data: { day: string; count: number }[] }) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground italic">No click data yet.</p>;
  const max = Math.max(1, ...data.map((d) => d.count));
  const W = 640;
  const H = 140;
  const pad = 6;
  const step = data.length > 1 ? (W - pad * 2) / (data.length - 1) : 0;
  const x = (i: number) => pad + i * step;
  const y = (count: number) => H - pad - (count / max) * (H - pad * 2);
  const points = data.map((d, i) => `${x(i).toFixed(1)},${y(d.count).toFixed(1)}`).join(' ');
  const area = `${pad},${H - pad} ${points} ${(W - pad).toFixed(1)},${H - pad}`;
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div className="space-y-1.5">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="img"
        aria-label={`Daily clicks over the last ${data.length} days: ${total} total, peak ${max} in one day`}
      >
        <polygon points={area} fill="var(--accent, #ff7c47)" opacity="0.22" />
        <polyline
          points={points}
          fill="none"
          stroke="var(--accent, #ff7c47)"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {data.map((d, i) => (
          <circle
            key={d.day}
            cx={x(i)}
            cy={y(d.count)}
            r={d.count === max && d.count > 0 ? 5 : 3}
            fill="var(--foreground, #14110f)"
            stroke="var(--card, #fff)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] font-mono font-bold text-muted-foreground">
        <span>{data[0].day}</span>
        <span>today: {data[data.length - 1].count}</span>
        <span>{data[data.length - 1].day}</span>
      </div>
    </div>
  );
}
