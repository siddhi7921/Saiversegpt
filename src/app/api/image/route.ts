import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { rateLimitResponse } from '@/lib/api-rate-limit';

export const runtime = 'nodejs';
const Body = z.object({ prompt: z.string().trim().min(1).max(4000) });
const ImageResponse = z.object({ choices: z.array(z.object({ message: z.object({ images: z.array(z.object({ image_url: z.object({ url: z.string() }) })).optional(), content: z.unknown().optional() }) })).default([]) });
export async function POST(request: NextRequest) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const clientIp = request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limited = await rateLimitResponse(request, `image:${user?.id ?? clientIp}`); if (limited) return limited;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Provide an image prompt.' }, { status: 400 });
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return NextResponse.json({ error: 'Image generation is not configured.' }, { status: 503 });
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000', 'X-Title': 'SaiverseGPT' },
      body: JSON.stringify({ model: process.env.OPENROUTER_IMAGE_MODEL ?? 'google/gemini-2.5-flash-image', messages: [{ role: 'user', content: parsed.data.prompt }], modalities: ['image', 'text'] }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) { const detail = await response.text(); console.error('OpenRouter image request failed', response.status, detail.slice(0, 500)); return NextResponse.json({ error: 'The image provider could not complete this request.' }, { status: 502 }); }
    const payload = ImageResponse.parse(await response.json());
    const images = payload.choices.flatMap((choice) => choice.message.images ?? []).map((image) => image.image_url.url).filter((url) => /^https:\/\//.test(url) || /^data:image\//.test(url));
    if (!images.length) return NextResponse.json({ error: 'The selected image model returned no image. Configure OPENROUTER_IMAGE_MODEL to an image-capable model.' }, { status: 502 });
    return NextResponse.json({ images, model: process.env.OPENROUTER_IMAGE_MODEL ?? 'google/gemini-2.5-flash-image' });
  } catch (error) { console.error('Image generation failed', error); return NextResponse.json({ error: 'Image generation failed. Please try again.' }, { status: 502 }); }
}
