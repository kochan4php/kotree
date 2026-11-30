import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { parseChangelog, versionId } from './changelog/parser';
import { getNotes } from './content';
import { weakEtag } from './http-cache';
import { parseMarkdown } from './markdown-parse';
import type { MarkdownBlock } from './markdown-parse';
import { site } from './site';
import { escapeXml } from './xml';

export { escapeXml };

// M29: feed plumbing shared by /rss.xml, /feed.json and the per-tag/series feeds.

// Real release date = the commit that first added the version heading.
// Falls back to build time on shallow clones / no git.
export function versionDate(title: string): string {
  try {
    const out = execSync(`git log --format=%cI -1 -S "## ${title}" -- CHANGELOG.md`, {
      encoding: 'utf8',
    }).trim();
    if (out) return new Date(out).toISOString();
  } catch {
    // no git at runtime
  }
  return new Date().toISOString();
}

// Markdown-lite blocks → simple escaped HTML for the feed body
export function blocksToHtml(blocks: MarkdownBlock[]): string {
  let html = '';
  for (const block of blocks) {
    if (block.type === 'h1' || block.type === 'h2' || block.type === 'h3') {
      const tag = block.type;
      html += `<${tag}>${escapeXml(block.text)}</${tag}>`;
    } else if (block.type === 'p') {
      html += `<p>${escapeXml(block.text)}</p>`;
    } else if (block.type === 'quote') {
      html += `<blockquote>${escapeXml(block.text)}</blockquote>`;
    } else if (block.type === 'callout') {
      html += `<p><strong>${escapeXml(block.kind)}:</strong> ${escapeXml(block.text)}</p>`;
    } else if (block.type === 'list') {
      html += `<ul>${block.items.map((item) => `<li>${escapeXml(item)}</li>`).join('')}</ul>`;
    } else if (block.type === 'code') {
      html += `<pre><code>${escapeXml(block.lines.join('\n'))}</code></pre>`;
    } else if (block.type === 'table') {
      const head = block.head.map((cell) => `<th>${escapeXml(cell)}</th>`).join('');
      const rows = block.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`).join('');
      html += `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    } else if (block.type === 'footnotes') {
      html += `<section>${block.items.map((item) => `<p>[${escapeXml(item.id)}] ${escapeXml(item.text)}</p>`).join('')}</section>`;
    }
  }
  return html;
}

// Markdown-lite blocks → plain text, which is what JSON Feed consumers want
export function blocksToText(blocks: MarkdownBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'list') return block.items.join('\n');
      if (block.type === 'code') return block.lines.join('\n');
      if (block.type === 'table') return [block.head, ...block.rows].map((row) => row.join(' · ')).join('\n');
      if (block.type === 'footnotes') return block.items.map((item) => `[${item.id}] ${item.text}`).join('\n');
      if (block.type === 'callout') return `${block.kind}: ${block.text}`;
      return block.text;
    })
    .filter(Boolean)
    .join('\n\n');
}

export interface RssItem {
  title: string;
  link: string;
  guid: string;
  date: Date;
  html: string;
  categories?: string[];
}

export interface RssChannel {
  title: string;
  description: string;
  homeUrl: string;
  selfUrl: string;
  items: RssItem[];
}

// M29: full-content RSS — every item carries <content:encoded> (the element
// readers actually use for full posts) next to the classic description.
export function rssDocument(channel: RssChannel): { xml: string; latest: Date } {
  const fallback = new Date();
  const latest = channel.items.reduce((max, item) => (item.date > max ? item.date : max), new Date(0));
  const items = channel.items
    .map(
      (item) => `
      <item>
        <title>${escapeXml(item.title)}</title>
        <link>${escapeXml(item.link)}</link>
        <guid>${escapeXml(item.guid)}</guid>
        <pubDate>${item.date.toUTCString()}</pubDate>${(item.categories ?? [])
        .map((category) => `\n        <category>${escapeXml(category)}</category>`)
        .join('')}
        <description><![CDATA[${item.html}]]></description>
        <content:encoded><![CDATA[${item.html}]]></content:encoded>
      </item>`
    )
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8" ?>
    <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
      <channel>
        <title>${escapeXml(channel.title)}</title>
        <link>${escapeXml(channel.homeUrl)}</link>
        <description>${escapeXml(channel.description)}</description>
        <language>en</language>
        <lastBuildDate>${(latest.getTime() ? latest : fallback).toUTCString()}</lastBuildDate>
        <atom:link href="${escapeXml(channel.selfUrl)}" rel="self" type="application/rss+xml" />
        ${items}
      </channel>
    </rss>`;

  return { xml: xml.trim(), latest: latest.getTime() ? latest : fallback };
}

// The "what's new" stream, built once for both /rss.xml and /feed.json.
export interface FeedEntry {
  date: Date;
  url: string;
  title: string;
  html: string;
  text: string;
  tags?: string[];
  updated?: string;
}

export function feedEntries(): FeedEntry[] {
  const changelog = parseChangelog(fs.readFileSync(path.join(process.cwd(), 'CHANGELOG.md'), 'utf-8'));
  const releases = changelog.versions.map((version) => {
    const dateMatch = version.title.match(/\d{4}-\d{2}-\d{2}/);
    return {
      date: dateMatch ? new Date(dateMatch[0]) : new Date(versionDate(version.title)),
      url: `${site.baseUrl}/changelog#${versionId(version.title)}`,
      title: version.title,
      html: blocksToHtml(version.blocks),
      text: blocksToText(version.blocks),
    };
  });
  const notes = getNotes().map((note) => {
    const blocks = parseMarkdown(note.body);
    return {
      date: new Date(note.date),
      url: `${site.baseUrl}/notes/${note.slug}`,
      title: `Note: ${note.title}`,
      html: blocksToHtml(blocks),
      text: blocksToText(blocks),
      tags: note.tags,
      updated: note.updated,
    };
  });
  return [...releases, ...notes].sort((a, b) => b.date.getTime() - a.date.getTime());
}

// Same note → item mapping for the tag and series feeds (K18: tags travel as
// categories, M29: full content in both description and content:encoded).
export function noteRssItem(note: { slug: string; title: string; date: string; body: string; tags: string[] }): RssItem {
  const url = `${site.baseUrl}/notes/${note.slug}`;
  return {
    title: note.title,
    link: url,
    guid: url,
    date: new Date(note.date),
    html: blocksToHtml(parseMarkdown(note.body)),
    categories: note.tags,
  };
}

// One caching contract on every feed: ETag + Last-Modified make a
// revalidation a body-less 304.
export function feedResponse(body: string, latest: Date, contentType: string): NextResponse {
  return new NextResponse(body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, s-maxage=1200, stale-while-revalidate=600',
      ETag: weakEtag(body),
      'Last-Modified': latest.toUTCString(),
    },
  });
}
