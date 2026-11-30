import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { recordPageView } from '@/connections/mongodb';
import { guardPublicWrite } from '@/lib/api-guard';
import { getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

// K3: one beacon per navigation; the server dedupes to one view per visitor
// per page per day, mirroring the click counter.
export async function POST(request: Request) {
  const blocked = await guardPublicWrite(request, 'pageview', { maxHits: 60, body: null });
  if (blocked) return blocked;

  const ip = getClientIp(request);

  let path = '';
  try {
    const body = (await request.json()) as { path?: unknown };
    if (typeof body.path === 'string') path = body.path;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (!path.startsWith('/') || path.length > 120) {
    return new NextResponse(null, { status: 400 });
  }

  const visitorHash = createHash('sha256')
    .update(`${ip}:${request.headers.get('user-agent') ?? ''}`)
    .digest('hex');

  await recordPageView(path, visitorHash).catch(() => {}); // beacons never fail loudly
  return new NextResponse(null, { status: 204 });
}
