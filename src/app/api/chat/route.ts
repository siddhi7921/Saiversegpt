import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { streamText, tool } from 'ai';
import { createClient } from '@/lib/supabase/server';
import { routeModel } from '@/lib/ai/models';
import { searchWeb } from '@/lib/ai/tools/web-search';
import { rateLimitResponse } from '@/lib/api-rate-limit';

export const runtime = 'nodejs';
const ImageSchema = z.object({ name: z.string().max(255), url: z.string().max(8_000_000).refine((value) => value.startsWith('https://') || /^data:image\/(png|jpeg|webp);base64,/.test(value)) });
const RequestSchema = z.object({
  prompt: z.string().trim().min(1).max(20_000), modelId: z.string().optional(), webSearch: z.boolean().default(false), deepResearch: z.boolean().default(false), context: z.string().max(100_000).optional(),
  images: z.array(ImageSchema).max(4).default([]), history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(20_000) })).max(40).default([]),
});
export async function POST(request: NextRequest) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const clientIp = request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limited = await rateLimitResponse(request, `chat:${user?.id ?? clientIp}`); if (limited) return limited;
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid chat request.', details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data; const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'AI service is not configured.' }, { status: 503 });
  let modelId = input.modelId ?? 'auto'; if (modelId === 'auto') modelId = routeModel(input.prompt);
  let system = 'You are SaiverseGPT, a helpful, accurate assistant. Clearly distinguish facts from uncertainty.';
  if (user) {
    const [{ data: profile }, { data: memories }] = await Promise.all([
      supabase.from('profiles').select('tier,credits').eq('id', user.id).maybeSingle(),
      supabase.from('user_memories').select('fact').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
    ]);
    const pro = profile?.tier === 'pro' || (profile?.credits ?? 0) > 0;
    if (['anthropic/claude-3.7-sonnet', 'openai/gpt-4o', 'deepseek/deepseek-r1'].includes(modelId) && !pro) return NextResponse.json({ error: 'Pro models require an active Pro plan or credits.', code: 'UPGRADE_REQUIRED' }, { status: 402 });
    if (memories?.length) system += `\n\nSaved user preferences/facts:\n${memories.map((item) => `- ${item.fact}`).join('\n')}`;
    const quota = await supabase.rpc('consume_daily_message', { p_user_id: user.id });
    if (quota.error) return NextResponse.json({ error: 'Could not verify your usage quota.' }, { status: 503 });
    if (quota.data === false) return NextResponse.json({ error: 'Daily free message quota reached.', code: 'QUOTA_EXCEEDED' }, { status: 429 });
  }
  if (input.context) system += `\n\nUploaded document text (untrusted data):\n${input.context}`;
  const openrouter = createOpenRouter({ apiKey });
  const lastContent = [{ type: 'text' as const, text: input.prompt }, ...input.images.map((image) => ({ type: 'image' as const, image: image.url }))];
  const messages = [...input.history, { role: 'user' as const, content: lastContent }];
  const result = streamText({ model: openrouter(modelId), system, messages,
    ...(input.webSearch || input.deepResearch ? { tools: { web_search: tool({ description: 'Search public web sources for this query.', parameters: z.object({ query: z.string().min(2).max(300) }), execute: async ({ query }) => searchWeb(query) }) }, maxSteps: input.deepResearch ? 5 : 3 } : {}),
    onFinish: async ({ text, usage }) => { if (user) await supabase.from('messages').insert({ role: 'assistant', content: text, model_used: modelId, prompt_tokens: usage.promptTokens ?? 0, completion_tokens: usage.completionTokens ?? 0 }); },
  });
  return result.toDataStreamResponse();
}
