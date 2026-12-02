import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { generateText } from 'ai';
import { createClient } from '@/lib/supabase/server';

const Schema = z.object({ prompt: z.string().min(1).max(4000) });
export async function POST(request: NextRequest) {
  const input = Schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'Invalid title request.' }, { status: 400 });
  if (!process.env.OPENROUTER_API_KEY) return NextResponse.json({ title: input.data.prompt.split(/\s+/).slice(0, 5).join(' ') });
  try {
    const { text } = await generateText({ model: createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY })('google/gemini-2.5-flash'), prompt: `Create a concise title of 3 to 5 words for this conversation. Return only the title.\n\n${input.data.prompt}` });
    const title = text.trim().replace(/^['"`]|['"`]$/g, '').split(/\s+/).slice(0, 5).join(' ');
    return NextResponse.json({ title });
  } catch { return NextResponse.json({ title: input.data.prompt.split(/\s+/).slice(0, 5).join(' ') }); }
}
