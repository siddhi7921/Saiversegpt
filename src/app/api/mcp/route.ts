import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { connectMcp, listMcpTools } from '@/lib/ai/mcp-client';
const Schema = z.object({ name: z.string().trim().min(1).max(80), server_url: z.string().url().max(2000) });
export async function GET() {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data, error } = await supabase.from('mcp_connections').select('id,name,server_url,is_active,created_at').eq('user_id', user.id).order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: 'Could not load MCP connections.' }, { status: 500 });
  return NextResponse.json({ connections: data });
}
export async function POST(request: NextRequest) {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const input = Schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'Provide a name and a valid public HTTPS MCP server URL.' }, { status: 400 });
  const { data: profile } = await supabase.from('profiles').select('tier').eq('id', user.id).maybeSingle();
  if (profile?.tier !== 'pro') return NextResponse.json({ error: 'MCP connections are available to Pro users.' }, { status: 403 });
  try { await connectMcp(input.data.server_url); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'MCP handshake failed.' }, { status: 422 }); }
  const { data, error } = await supabase.from('mcp_connections').insert({ ...input.data, user_id: user.id }).select('id,name,server_url,is_active,created_at').single();
  if (error) return NextResponse.json({ error: 'Could not save MCP connection.' }, { status: 500 });
  return NextResponse.json({ connection: data }, { status: 201 });
}
export async function PATCH(request: NextRequest) {
  const input = z.object({ id: z.string().uuid(), is_active: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'Invalid connection update.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { error } = await supabase.from('mcp_connections').update({ is_active: input.data.is_active }).eq('id', input.data.id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Could not update MCP connection.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id'); if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Valid connection id required.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { error } = await supabase.from('mcp_connections').delete().eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Could not delete MCP connection.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
