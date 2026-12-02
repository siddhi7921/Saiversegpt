import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { z } from 'zod';
export const runtime = 'nodejs';
function verifySignature(raw: string, header: string, secret: string) {
  const parts = header.split(',').map((part) => part.trim().split('=')); const timestamp = parts.find(([key]) => key === 't')?.[1]; const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex'); const expectedBytes = Buffer.from(expected, 'hex');
  return signatures.some((signature) => { const candidate = Buffer.from(signature, 'hex'); return candidate.length === expectedBytes.length && timingSafeEqual(candidate, expectedBytes); });
}
const Event = z.object({ type: z.string(), data: z.object({ object: z.object({ id: z.string(), payment_status: z.string().optional(), amount_total: z.number().int().nonnegative().optional(), currency: z.string().optional(), metadata: z.object({ user_id: z.string().uuid(), plan_type: z.enum(['pro_monthly', 'credits_pack']) }).optional(), subscription: z.string().optional() }) }) });
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET; if (!secret) return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  const raw = await request.text(); if (!verifySignature(raw, request.headers.get('stripe-signature') ?? '', secret)) return NextResponse.json({ error: 'Invalid or expired webhook signature.' }, { status: 401 });
  let decoded: unknown; try { decoded = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 }); }
  const event = Event.safeParse(decoded); if (!event.success) return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  if (event.data.type !== 'checkout.session.completed') return NextResponse.json({ received: true });
  const session = event.data.data.object; const metadata = session.metadata; if (!metadata?.user_id || !metadata.plan_type) return NextResponse.json({ error: 'Checkout metadata missing.' }, { status: 400 });
  if (session.payment_status && session.payment_status !== 'paid' && metadata.plan_type === 'credits_pack') return NextResponse.json({ received: true });
  const admin = createAdminClient(); const paymentId = session.id;
  const { error } = await admin.from('transactions').insert({ user_id: metadata.user_id, provider: 'stripe', provider_payment_id: paymentId, plan_type: metadata.plan_type, amount_cents: session.amount_total ?? 0, currency: (session.currency ?? 'usd').toUpperCase(), status: 'paid' });
  if (error) { if (error.code === '23505') return NextResponse.json({ received: true, duplicate: true }); return NextResponse.json({ error: 'Could not record payment.' }, { status: 500 }); }
  if (metadata.plan_type === 'pro_monthly') { const { error: profileError } = await admin.from('profiles').update({ tier: 'pro' }).eq('id', metadata.user_id); if (profileError) return NextResponse.json({ error: 'Payment recorded; profile update failed.' }, { status: 500 }); }
  else { const { data: profile } = await admin.from('profiles').select('credits').eq('id', metadata.user_id).maybeSingle(); const { error: profileError } = await admin.from('profiles').update({ credits: (profile?.credits ?? 0) + Number(process.env.CREDIT_PACK_CREDITS ?? 100) }).eq('id', metadata.user_id); if (profileError) return NextResponse.json({ error: 'Payment recorded; credit update failed.' }, { status: 500 }); }
  return NextResponse.json({ received: true });
}
