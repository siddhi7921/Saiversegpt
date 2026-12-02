import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { z } from 'zod';

export const runtime = 'nodejs';

const Entity = z.object({
  id: z.string(),
  amount: z.number().int().nonnegative(),
  currency: z.string().default('INR'),
  notes: z.object({
    user_id: z.string().uuid(),
    plan_type: z.enum(['pro_monthly', 'credits_pack']),
  }),
});

function equalHex(a: string, b: string) {
  if (!/^[\da-f]+$/i.test(a) || !/^[\da-f]+$/i.test(b)) return false;
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });

  const raw = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const expected = createHmac('sha256', secret).update(raw).digest('hex');
  if (!equalHex(signature, expected)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }

  const body = z.object({
    event: z.string(),
    payload: z.object({
      payment: z.object({ entity: z.unknown() }).optional(),
      order: z.object({ entity: z.unknown() }).optional(),
    }),
  }).safeParse(decoded);
  if (!body.success) return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  if (!['payment.captured', 'order.paid'].includes(body.data.event)) {
    return NextResponse.json({ received: true });
  }

  const rawEntity = body.data.payload.payment?.entity ?? body.data.payload.order?.entity;
  const entity = Entity.safeParse(rawEntity);
  if (!entity.success) return NextResponse.json({ error: 'Payment metadata is missing.' }, { status: 400 });

  const { id: paymentId, amount, currency, notes } = entity.data;
  const { user_id: userId, plan_type: plan } = notes;
  const admin = createAdminClient();
  const { error: transactionError } = await admin.from('transactions').insert({
    user_id: userId,
    provider: 'razorpay',
    provider_payment_id: paymentId,
    plan_type: plan,
    amount_cents: Math.round(amount / 100),
    currency,
    status: 'paid',
  });

  if (transactionError) {
    if (transactionError.code === '23505') {
      return NextResponse.json({ received: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Could not record payment.' }, { status: 500 });
  }

  if (plan === 'pro_monthly') {
    const { error } = await admin.from('profiles').update({ tier: 'pro' }).eq('id', userId);
    if (error) return NextResponse.json({ error: 'Payment recorded; profile update failed.' }, { status: 500 });
  } else {
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('credits')
      .eq('id', userId)
      .maybeSingle();
    if (profileError || !profile) {
      return NextResponse.json({ error: 'Payment recorded; profile lookup failed.' }, { status: 500 });
    }

    const creditsToAdd = Number(process.env.CREDIT_PACK_CREDITS ?? 100);
    if (!Number.isSafeInteger(creditsToAdd) || creditsToAdd <= 0) {
      return NextResponse.json({ error: 'Credit pack is misconfigured.' }, { status: 500 });
    }
    const { error: creditError } = await admin
      .from('profiles')
      .update({ credits: profile.credits + creditsToAdd })
      .eq('id', userId);
    if (creditError) {
      return NextResponse.json({ error: 'Payment recorded; credit update failed.' }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
