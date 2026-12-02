import { MODEL_OPTIONS } from '@/lib/ai/models';

export const revalidate = 3600;

export async function GET() {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', { next: { revalidate: 3600 } });
    if (!response.ok) throw new Error('OpenRouter model catalog unavailable');
    const payload = await response.json() as { data?: Array<{ id: string; name?: string; pricing?: { prompt?: string; completion?: string }; context_length?: number }> };
    const models = (payload.data ?? []).map((model) => ({
      id: model.id,
      name: model.name ?? model.id,
      contextLength: model.context_length ?? null,
      free: model.id.endsWith(':free') || MODEL_OPTIONS.some((item) => item.id === model.id && item.tier === 'fast'),
      tier: MODEL_OPTIONS.find((item) => item.id === model.id)?.tier ?? (model.id.endsWith(':free') ? 'fast' : 'pro'),
    }));
    return Response.json({ models }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300' } });
  } catch {
    return Response.json({ models: MODEL_OPTIONS.map((item) => ({ id: item.id, name: item.label, tier: item.tier, free: item.tier === 'fast' })) });
  }
}
