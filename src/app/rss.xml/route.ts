import { feedEntries, feedResponse, rssDocument } from '@/lib/feed';
import { site } from '@/lib/site';

// Static at build time: git history exists during the build, not at runtime
export const dynamic = 'force-static';

export async function GET() {
  const { xml, latest } = rssDocument({
    title: `${site.title} — Changelog & Notes`,
    description: `Latest updates and notes from ${site.name}`,
    homeUrl: site.baseUrl,
    selfUrl: `${site.baseUrl}/rss.xml`,
    // One stream, newest first. Tags travel with notes as categories (K18).
    items: feedEntries().map((entry) => ({
      title: entry.title,
      link: entry.url,
      guid: entry.url,
      date: entry.date,
      html: entry.html,
      categories: entry.tags,
    })),
  });

  return feedResponse(xml, latest, 'application/xml; charset=utf-8');
}
