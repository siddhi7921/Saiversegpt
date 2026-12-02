import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimitResponse } from '@/lib/api-rate-limit';

export const runtime = 'nodejs';
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const limited = await rateLimitResponse(request, `upload:${request.ip ?? 'unknown'}`);
  if (limited) return limited;
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'A file is required.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Files must be 5 MB or smaller.' }, { status: 413 });
  const allowed = new Set(['text/plain', 'text/markdown', 'text/csv', 'application/pdf']);
  if (!allowed.has(file.type) && !/\.(txt|md|csv|pdf)$/i.test(file.name)) return NextResponse.json({ error: 'Supported files: TXT, MD, CSV, PDF.' }, { status: 415 });
  try {
    let text: string;
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const pdfParse = (await import('pdf-parse')).default;
      text = (await pdfParse(Buffer.from(await file.arrayBuffer()))).text;
    } else text = await file.text();
    return NextResponse.json({ name: z.string().parse(file.name), text: text.slice(0, 100_000) });
  } catch {
    return NextResponse.json({ error: 'Could not extract text from this file.' }, { status: 422 });
  }
}
