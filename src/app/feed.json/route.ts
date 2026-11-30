import { feedEntries, feedResponse } from '@/lib/feed';
import { site } from '@/lib/site';

// K21: the JSON Feed twin of /rss.xml — same stream (changelog + notes),
// machine-friendlier format. Static at build time: git history exists during
// the build, not at runtime.
export const dynamic = 'force-static';

export async function GET() {
  const entries = feedEntries();
  const body = JSON.stringify(
    {
      version: 'https://jsonfeed.org/version/1.1',
      title: `${site.title} — Changelog & Notes`,
      home_page_url: site.baseUrl,
      feed_url: `${site.baseUrl}/feed.json`,
      language: 'en',
      icon: `${site.baseUrl}/icons/icon-192x192.png`,
      favicon: `${site.baseUrl}/favicon.ico`,
      authors: [{ name: site.name, url: site.baseUrl }],
      // M29: 1.1 completeness — both content types, modified date, tags.
      items: entries.map((entry) => ({
        id: entry.url,
        url: entry.url,
        title: entry.title,
        content_html: entry.html,
        content_text: entry.text,
        date_published: entry.date.toISOString(),
        ...(entry.updated ? { date_modified: new Date(entry.updated).toISOString() } : {}),
        ...(entry.tags?.length ? { tags: entry.tags } : {}),
      })),
    },
    null,
    2
  );

  return feedResponse(body, entries[0]?.date ?? new Date(), 'application/feed+json; charset=utf-8');
}
