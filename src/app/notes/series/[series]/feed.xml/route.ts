import { collectSeries, getNotes, getSeriesNotes } from '@/lib/content';
import { feedResponse, noteRssItem, rssDocument } from '@/lib/feed';
import { site } from '@/lib/site';
import { NextResponse } from 'next/server';

// A series is a reading order, so its feed keeps the same order rather than
// reverse-chronological dates. Full note content, same as /rss.xml.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return collectSeries(getNotes()).map((entry) => ({ series: entry.slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ series: string }> }) {
  const { series } = await params;
  const notes = getNotes();
  const match = collectSeries(notes).find((entry) => entry.slug === series);
  if (!match) return new NextResponse('Not found', { status: 404 });

  const { xml, latest } = rssDocument({
    title: `${site.title} — ${match.series}`,
    description: `Kotree notes in the series "${match.series}"`,
    homeUrl: `${site.baseUrl}/notes/series/${series}`,
    selfUrl: `${site.baseUrl}/notes/series/${series}/feed.xml`,
    items: getSeriesNotes(notes, series).map(noteRssItem),
  });

  return feedResponse(xml, latest, 'application/xml; charset=utf-8');
}
