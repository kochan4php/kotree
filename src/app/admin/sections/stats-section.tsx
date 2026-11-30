'use client';

import { BarChart3, Bug, Eye, Gauge } from 'lucide-react';
import { Badge, Panel, TrendChart, VitalsTrend } from './helpers';
import { SectionSkeleton } from './section-skeleton';
import type { Overview } from './types';

function BarRow({ label, count, max, wide, title }: { label: string; count: number; max: number; wide?: boolean; title?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={
          wide
            ? 'w-40 shrink-0 truncate font-mono text-xs font-bold text-foreground'
            : 'w-24 shrink-0 text-xs font-bold uppercase tracking-wide text-foreground truncate'
        }
        title={title}
      >
        {label}
      </span>
      <div className="flex-1 h-4 rounded border-2 border-foreground bg-secondary overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${Math.max(3, (count / max) * 100)}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-xs font-mono font-bold text-foreground">{count}</span>
    </div>
  );
}

export function StatsSection({ authed, overview }: { authed: boolean; overview: Overview | null }) {
  if (!authed) return null;
  if (overview?.links === undefined) return <SectionSkeleton label="Loading click stats" />;

  const maxCount = Math.max(1, ...overview.links.map((link) => link.count));
  const maxPageviews = Math.max(1, ...(overview.pageviews ?? []).map((page) => page.count));
  const maxCsp = Math.max(1, ...(overview.csp ?? []).map((violation) => violation.count));

  return (
    <>
      <Panel
        title="Clicks by link"
        icon={<BarChart3 className="w-5 h-5 text-accent-ink" />}
        gap={4}
        action={
          <span className="rounded-full bg-foreground text-background font-mono text-xs font-bold px-3 py-1 border-2 border-foreground">
            {overview.totalClicks} total
          </span>
        }
      >
        {overview.links.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No clicks recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {overview.links.map((link) => (
              <BarRow key={link.name} label={link.name} count={link.count} max={maxCount} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Daily clicks (14 days)">
        <TrendChart data={overview.daily ?? []} />
      </Panel>

      <Panel title="Web vitals (p75, 7 days)" icon={<Gauge className="w-5 h-5 text-accent-ink" />}>
        {(overview.vitals ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No vitals recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-1 pr-2 font-bold">Page</th>
                  <th className="py-1 pr-2 font-bold">Metric</th>
                  <th className="py-1 pr-2 font-bold">p75</th>
                  <th className="py-1 pr-2 font-bold">Rating</th>
                  <th className="py-1 pr-2 font-bold">30d trend</th>
                  <th className="py-1 font-bold">Samples</th>
                </tr>
              </thead>
              <tbody>
                {(overview.vitals ?? []).map((vital) => (
                  <tr key={`${vital.page}:${vital.metric}`} className="border-t-2 border-dashed border-foreground/20">
                    <td className="py-1.5 pr-2 font-mono text-foreground">{vital.page}</td>
                    <td className="py-1.5 pr-2 font-bold text-foreground">{vital.metric}</td>
                    <td className="py-1.5 pr-2 font-mono text-foreground">
                      {vital.metric === 'CLS' ? vital.p75.toFixed(3) : `${vital.p75} ms`}
                    </td>
                    <td className="py-1.5 pr-2">
                      <Badge tone={vital.rating === 'good' ? 'green' : vital.rating === 'ni' ? 'amber' : 'red'}>
                        {vital.rating}
                      </Badge>
                    </td>
                    <td className="py-1.5 pr-2">
                      <VitalsTrend weeks={vital.weeks ?? []} metric={vital.metric} />
                    </td>
                    <td className="py-1.5 font-mono text-muted-foreground">
                      {vital.good}/{vital.total} good
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Pageviews (7 days)" icon={<Eye className="w-5 h-5 text-accent-ink" />}>
        {(overview.pageviews ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No pageviews recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {(overview.pageviews ?? []).map((page) => (
              <BarRow key={page.path} label={page.path} count={page.count} max={maxPageviews} wide title={page.path} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="CSP violations (top 5)" icon={<Bug className="w-5 h-5 text-accent-ink" />}>
        {(overview.csp ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground italic">Nothing blocked lately — the policy is quiet.</p>
        ) : (
          <div className="space-y-2">
            {(overview.csp ?? []).map((violation) => (
              <BarRow
                key={violation.message}
                label={violation.message}
                count={violation.count}
                max={maxCsp}
                wide
                title={violation.message}
              />
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
