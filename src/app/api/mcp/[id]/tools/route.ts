import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { listMcpTools } from '@/lib/ai/mcp-client';
const Params = z.object({ id: z.string().uuid() });
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!Params.safeParse({ id }).success) return NextResponse.json({ error: 'Invalid connection id.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data: connection } = await supabase.from('mcp_connections').select('server_url,is_active').eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!connection?.is_active) return NextResponse.json({ error: 'Active MCP connection not found.' }, { status: 404 });
  try { return NextResponse.json({ tools: await listMcpTools(connection.server_url) }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not list MCP tools.' }, { status: 502 }); }
}
