import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimitResponse } from '@/lib/api-rate-limit';

export const runtime = 'nodejs';
const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const extension = (filename: string) => filename.slice(filename.lastIndexOf('.')).toLowerCase();

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const clientIp = request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limited = await rateLimitResponse(request, `upload:${user?.id ?? clientIp}`);
  if (limited) return limited;
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'Invalid multipart upload.' }, { status: 400 }); }
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'A file is required.' }, { status: 400 });
  if (!file.size || file.size > MAX_BYTES) return NextResponse.json({ error: 'Files must be between 1 byte and 5 MB.' }, { status: 413 });
  const ext = extension(file.name);
  const imageMime = IMAGE_TYPES[ext];
  if (imageMime) {
    if (file.type && file.type !== imageMime) return NextResponse.json({ error: 'The image file type does not match its extension.' }, { status: 415 });
    try {
      const bytes = Buffer.from(await file.arrayBuffer());
      const bucket = process.env.SUPABASE_STORAGE_BUCKET;
      if (user && bucket) {
        const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`;
        const uploaded = await supabase.storage.from(bucket).upload(path, bytes, { contentType: imageMime, upsert: false });
        if (!uploaded.error) {
          const { data: publicUrl } = supabase.storage.from(bucket).getPublicUrl(path);
          if (publicUrl.publicUrl) return NextResponse.json({ kind: 'image', name: z.string().parse(file.name), imageUrl: publicUrl.publicUrl });
          const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60);
          if (signed?.signedUrl) return NextResponse.json({ kind: 'image', name: file.name, imageUrl: signed.signedUrl });
        }
      }
      const imageUrl = `data:${imageMime};base64,${bytes.toString('base64')}`;
      return NextResponse.json({ kind: 'image', name: z.string().parse(file.name), imageUrl });
    } catch { return NextResponse.json({ error: 'Could not process this image.' }, { status: 422 }); }
  }
  const allowed = new Set(['.txt', '.md', '.csv', '.pdf']);
  if (!allowed.has(ext)) return NextResponse.json({ error: 'Supported files: TXT, MD, CSV, PDF, PNG, JPG, JPEG, WEBP.' }, { status: 415 });
  try {
    let text: string;
    if (ext === '.pdf') { const pdfParse = (await import('pdf-parse')).default; text = (await pdfParse(Buffer.from(await file.arrayBuffer()))).text; }
    else text = await file.text();
    return NextResponse.json({ kind: 'text', name: z.string().parse(file.name), text: text.slice(0, 100_000) });
  } catch { return NextResponse.json({ error: 'Could not extract text from this file.' }, { status: 422 }); }
}
