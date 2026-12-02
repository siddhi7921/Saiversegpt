import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const Body = z.object({ fact: z.string().trim().min(1).max(1000), category: z.string().max(80).default('general') });
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data, error } = await supabase.from('user_memories').select('id,fact,category,created_at').eq('user_id', user.id).order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: 'Could not load memories.' }, { status: 500 });
  return NextResponse.json({ memories: data });
}
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const input = Body.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'Invalid memory.' }, { status: 400 });
  const { data, error } = await supabase.from('user_memories').insert({ ...input.data, user_id: user.id }).select().single();
  if (error) return NextResponse.json({ error: 'Could not save memory.' }, { status: 500 });
  return NextResponse.json({ memory: data }, { status: 201 });
}
export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id');
  if (!id || !z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Valid memory id required.' }, { status: 400 });
  const { error } = await supabase.from('user_memories').delete().eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Could not delete memory.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
