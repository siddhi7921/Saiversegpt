import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const Params = z.object({ id: z.string().uuid() });
export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!Params.safeParse({ id }).success) return NextResponse.json({ error: 'Invalid conversation id.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data: source } = await supabase.from('conversations').select('id,title,model_id,agent_id').eq('id', id).eq('is_public', true).maybeSingle();
  if (!source) return NextResponse.json({ error: 'Shared conversation not found.' }, { status: 404 });
  const { data: clone, error } = await supabase.from('conversations').insert({ user_id: user.id, title: `Copy of ${source.title}`.slice(0, 100), model_id: source.model_id, agent_id: source.agent_id }).select('id').single();
  if (error || !clone) return NextResponse.json({ error: 'Could not clone conversation.' }, { status: 500 });
  const { data: messages } = await supabase.from('messages').select('role,content,model_used,attachments').eq('conversation_id', id).order('created_at');
  if (messages?.length) {
    const { error: insertError } = await supabase.from('messages').insert(messages.map((message) => ({ ...message, conversation_id: clone.id })));
    if (insertError) { await supabase.from('conversations').delete().eq('id', clone.id); return NextResponse.json({ error: 'Could not copy shared messages.' }, { status: 500 }); }
  }
  return NextResponse.json({ id: clone.id }, { status: 201 });
}
