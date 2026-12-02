import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const Input = z.object({ provider: z.enum(['stripe', 'razorpay']), plan: z.enum(['pro_monthly', 'credits_pack']) });
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  const input = Input.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'Choose a supported provider and plan.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in before checkout.' }, { status: 401 });
  const origin = request.nextUrl.origin;
  if (input.data.provider === 'stripe') {
    const secret = process.env.STRIPE_SECRET_KEY; const price = process.env[input.data.plan === 'pro_monthly' ? 'STRIPE_PRO_PRICE_ID' : 'STRIPE_CREDITS_PRICE_ID'];
    if (!secret || !price) return NextResponse.json({ error: 'Stripe checkout is not configured. Set STRIPE_SECRET_KEY and the matching Stripe price ID.' }, { status: 503 });
    const form = new URLSearchParams({ mode: input.data.plan === 'pro_monthly' ? 'subscription' : 'payment', success_url: `${origin}/?checkout=success`, cancel_url: `${origin}/?checkout=cancelled`, client_reference_id: user.id, customer_email: user.email ?? '', 'line_items[0][price]': price, 'line_items[0][quantity]': '1', 'metadata[user_id]': user.id, 'metadata[plan_type]': input.data.plan, 'subscription_data[metadata][user_id]': user.id, 'subscription_data[metadata][plan_type]': input.data.plan, 'payment_intent_data[metadata][user_id]': user.id, 'payment_intent_data[metadata][plan_type]': input.data.plan });
    try { const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/x-www-form-urlencoded' }, body: form, signal: AbortSignal.timeout(15_000) }); const data = await response.json(); if (!response.ok || !data.url) return NextResponse.json({ error: data.error?.message ?? 'Could not create Stripe checkout.' }, { status: 502 }); return NextResponse.json({ url: data.url, sessionId: data.id }); }
    catch { return NextResponse.json({ error: 'Stripe checkout is temporarily unavailable.' }, { status: 502 }); }
  }
  const keyId = process.env.RAZORPAY_KEY_ID; const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return NextResponse.json({ error: 'Razorpay checkout is not configured.' }, { status: 503 });
  const amount = Number(process.env[input.data.plan === 'pro_monthly' ? 'RAZORPAY_PRO_AMOUNT_PAISE' : 'RAZORPAY_CREDITS_AMOUNT_PAISE'] ?? (input.data.plan === 'pro_monthly' ? '99900' : '19900'));
  if (!Number.isSafeInteger(amount) || amount < 100) return NextResponse.json({ error: 'Invalid Razorpay plan amount.' }, { status: 500 });
  try {
    const response = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`, 'content-type': 'application/json' }, body: JSON.stringify({ amount, currency: 'INR', receipt: `${user.id.slice(0, 8)}-${Date.now()}`, notes: { user_id: user.id, plan_type: input.data.plan } }), signal: AbortSignal.timeout(15_000) });
    const data = await response.json(); if (!response.ok) return NextResponse.json({ error: data.error?.description ?? 'Could not create Razorpay order.' }, { status: 502 });
    return NextResponse.json({ provider: 'razorpay', orderId: data.id, amount: data.amount, currency: data.currency, keyId });
  } catch { return NextResponse.json({ error: 'Razorpay checkout is temporarily unavailable.' }, { status: 502 }); }
}
