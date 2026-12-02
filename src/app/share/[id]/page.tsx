import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SharedThread } from '@/components/chat/SharedThread';

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: conversation } = await supabase.from('conversations').select('id,title,created_at').eq('id', id).eq('is_public', true).maybeSingle();
  if (!conversation) notFound();
  const { data: messages } = await supabase.from('messages').select('id,role,content,model_used,created_at').eq('conversation_id', id).order('created_at');
  return <SharedThread conversation={conversation} messages={messages ?? []} />;
}
