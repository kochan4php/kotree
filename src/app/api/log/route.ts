import { NextResponse } from 'next/server';
import { addClientError } from '@/connections/mongodb';
import { guardPublicWrite } from '@/lib/api-guard';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 20_000;
const MAX_LEN = { message: 500, source: 100, stack: 2000, url: 300 };

// Client error reports (R41). Called by the ErrorReporter component via
// sendBeacon; the admin dashboard reads them back through /api/admin/overview.
export async function POST(request: Request) {
  const blocked = await guardPublicWrite(request, 'log', { maxHits: 10 });
  if (blocked) return blocked;

  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return new NextResponse('Payload Too Large', { status: 413 });
  }

  let body: { message?: unknown; source?: unknown; stack?: unknown; url?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new NextResponse('Bad Request', { status: 400 });
  }

  const message = typeof body.message === 'string' ? body.message.slice(0, MAX_LEN.message) : '';
  if (!message.trim()) return new NextResponse('Bad Request', { status: 400 });

  // Reporting is best effort: a database hiccup must not turn a valid report
  // into a client error, or the reporter will show the wrong thing.
  await addClientError({
    message,
    source: typeof body.source === 'string' ? body.source.slice(0, MAX_LEN.source) : 'error',
    stack: typeof body.stack === 'string' ? body.stack.slice(0, MAX_LEN.stack) : undefined,
    url: typeof body.url === 'string' ? body.url.slice(0, MAX_LEN.url) : undefined,
  }).catch(() => {});
  return new NextResponse('OK', { status: 200 });
}
