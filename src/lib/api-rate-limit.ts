import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export async function rateLimitResponse(request: NextRequest, identity: string) {
  try {
    const result = await (await import('@/lib/rate-limit')).enforceRateLimit(identity);
    if (!result.success) return NextResponse.json({ error: 'Rate limit exceeded. Please wait a minute and try again.' }, { status: 429, headers: { 'Retry-After': '60' } });
    return null;
  } catch (error) {
    console.error('Rate limiter unavailable', error);
    return NextResponse.json({ error: 'Rate limiting is temporarily unavailable.' }, { status: 503 });
  }
}
