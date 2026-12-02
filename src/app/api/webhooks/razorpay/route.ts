import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { z } from 'zod';
export const runtime = 'nodejs';
const Entity = z.object({ id: z.string(), amount: z.number().int().nonnegative(), currency: z.string().default('INR'), notes: z.object({ user_id: z.string().uuid(), plan_type: z.enum(['pro_monthly', 'credits_pack']) }) });
function equalHex(a: string, b: string) { const left = Buffer.from(a, 'hex'); const right = Buffer.from(b, 'hex'); return left.length === right.length && timingSafeEqual(left, right); }
export async function POST(request: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET; if (!secret) return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  const raw = await request.text(); const signature = request.headers.get('x-razorpay-signature') ?? '';
  const expected = createHmac('sha256', secret).update(raw).digest('hex'); if (!equalHex(signature, expected)) return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  const body = z.object({ event: z.string(), payload: z.object({ payment: z.object({ entity: z.unknown() }).optional(), order: z.object({ entity: z.unknown() }).optional() }) }).safeParse(JSON.parse(raw));
  if (!body.success) return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  if (!['payment.captured', 'order.paid'].includes(body.data.event)) return NextResponse.json({ received: true });
  const rawEntity = body.data.payload.payment?.entity ?? body.data.payload.order?.entity;
  const entity = Entity.safeParse(rawEntity); if (!entity.success) return NextResponse.json({ error: 'Payment metadata is missing.' }, { status: 400 });
  const paymentId = entity.data.id; const plan = entity.data.notes.plan_type; const admin = createAdminClient();
  const { error } = await admin.from('transactions').insert({ user_id: entity.data.notes.user_id, provider: 'razorpay', provider_payment_id: paymentId, plan_type: plan, amount_cents: Math.round(entity.data.amount / 100), currency: entity.data.currency, status: 'paid' });
  if (error) { if (error.code === '23505') return NextResponse.json({ received: true, duplicate: true }); return NextResponse.json({ error: 'Could not record payment.' }, { status: 500 }); }
  const update = plan === 'pro_monthly' ? await admin.from('profiles').update({ tier: 'pro' }).eq('id', entity.data.notes.user_id) : await admin.from('profiles').update({ credits: admin.rpc ? undefined : undefined }).eq('id', entity.data.notes.user_id);
  if (update.error && plan === 'pro_monthly') return NextResponse.json({ error: 'Payment recorded; profile update failed.' }, { status: 500 });
  if (plan === 'credits_pack') {
    const { data: profile } = await admin.from('profiles').select('credits').eq('id', entity.data.notes.user_id).maybeSingle();
    const { error: creditError } = await admin.from('profiles').update({ credits: (profile?.credits ?? 0) + Number(process.env.CREDIT_PACK_CREDITS ?? 100) }).eq('id', entity.data.notes.user_id);
    if (creditError) return NextResponse.json({ error: 'Payment recorded; credit update failed.' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
