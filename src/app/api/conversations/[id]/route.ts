import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const Params = z.object({ id: z.string().uuid() });
const Patch = z.object({ title: z.string().trim().min(1).max(100).optional(), is_pinned: z.boolean().optional(), is_public: z.boolean().optional(), model_id: z.string().max(120).optional() }).strict();
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!Params.safeParse({ id }).success) return NextResponse.json({ error: 'Invalid conversation id.' }, { status: 400 });
  const input = Patch.safeParse(await request.json().catch(() => null)); if (!input.success || !Object.keys(input.data ?? {}).length) return NextResponse.json({ error: 'Invalid conversation update.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data, error } = await supabase.from('conversations').update(input.data).eq('id', id).eq('user_id', user.id).select().maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not update conversation.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  return NextResponse.json({ conversation: data });
}
export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!Params.safeParse({ id }).success) return NextResponse.json({ error: 'Invalid conversation id.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { error, count } = await supabase.from('conversations').delete({ count: 'exact' }).eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Could not delete conversation.' }, { status: 500 });
  return NextResponse.json({ ok: true, count });
}
