import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const CreateSchema = z.object({ title: z.string().trim().min(1).max(100).default('New chat'), model_id: z.string().max(120).optional(), agent_id: z.string().uuid().nullable().optional() });
export async function GET(request: NextRequest) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  let requestQuery = supabase.from('conversations').select('id,title,model_id,agent_id,is_pinned,is_public,created_at,updated_at').eq('user_id', user.id).order('updated_at', { ascending: false });
  if (query) requestQuery = requestQuery.ilike('title', `%${query.replace(/[%_,]/g, '')}%`);
  const { data, error } = await requestQuery;
  if (error) return NextResponse.json({ error: 'Could not load conversations.' }, { status: 500 });
  return NextResponse.json({ conversations: data });
}
export async function POST(request: NextRequest) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const parsed = CreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 });
  const { data, error } = await supabase.from('conversations').insert({ ...parsed.data, user_id: user.id }).select().single();
  if (error) return NextResponse.json({ error: 'Could not create conversation.' }, { status: 500 });
  return NextResponse.json({ conversation: data }, { status: 201 });
}
