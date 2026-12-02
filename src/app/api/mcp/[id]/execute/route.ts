import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { callMcpTool } from '@/lib/ai/mcp-client';
const Params = z.object({ id: z.string().uuid() });
const Input = z.object({ name: z.string().min(1).max(200), arguments: z.record(z.unknown()).default({}), confirmed: z.boolean().default(false) });
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!Params.safeParse({ id }).success) return NextResponse.json({ error: 'Invalid connection id.' }, { status: 400 });
  const input = Input.safeParse(await request.json().catch(() => null)); if (!input.success) return NextResponse.json({ error: 'Invalid MCP tool request.' }, { status: 400 });
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data: connection } = await supabase.from('mcp_connections').select('server_url,is_active').eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!connection?.is_active) return NextResponse.json({ error: 'Active MCP connection not found.' }, { status: 404 });
  try {
    const result = await callMcpTool(connection.server_url, input.data.name, input.data.arguments, input.data.confirmed);
    if (result.approvalRequired) return NextResponse.json({ ...result, confirmation: 'This tool may modify data or contact external services. Approve explicitly to run it.' }, { status: 202 });
    return NextResponse.json(result);
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'MCP tool execution failed.' }, { status: 502 }); }
}
