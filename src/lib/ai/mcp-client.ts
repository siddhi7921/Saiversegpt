import { createHash, randomUUID } from 'node:crypto';

export type McpTool = { name: string; description?: string; inputSchema?: Record<string, unknown>; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint?: boolean } };

type RpcResult<T> = { result?: T; error?: { message?: string } };

function validateEndpoint(endpoint: string) {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hostname === 'localhost' || url.hostname.endsWith('.local') || /^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) throw new Error('MCP endpoints must be public HTTPS URLs.');
  return url;
}

async function rpc<T>(endpoint: string, method: string, params?: unknown, sessionId?: string) {
  const url = validateEndpoint(endpoint);
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-03-26' };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: randomUUID(), method, ...(params === undefined ? {} : { params }) }), signal: AbortSignal.timeout(15_000), redirect: 'error' });
  if (!response.ok) throw new Error(`MCP server returned HTTP ${response.status}.`);
  const body = await response.text();
  let parsed: RpcResult<T>;
  try { parsed = JSON.parse(body) as RpcResult<T>; }
  catch {
    const dataLine = body.split(/\r?\n/).find((line) => line.startsWith('data:'));
    if (!dataLine) throw new Error('MCP server returned an invalid response.');
    parsed = JSON.parse(dataLine.slice(5).trim()) as RpcResult<T>;
  }
  if (parsed.error) throw new Error(parsed.error.message ?? 'MCP request failed.');
  if (!parsed.result) throw new Error('MCP response did not contain a result.');
  return { result: parsed.result, sessionId: response.headers.get('mcp-session-id') ?? sessionId };
}

export async function connectMcp(endpoint: string) {
  validateEndpoint(endpoint);
  const initialized = await rpc<{ protocolVersion?: string; capabilities?: unknown }>(endpoint, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'SaiverseGPT', version: '1.0.0' } });
  await rpc(endpoint, 'notifications/initialized', undefined, initialized.sessionId).catch(() => undefined);
  return initialized.sessionId;
}

export async function listMcpTools(endpoint: string) {
  const sessionId = await connectMcp(endpoint);
  const response = await rpc<{ tools?: McpTool[] }>(endpoint, 'tools/list', {}, sessionId);
  return response.result.tools ?? [];
}

export async function callMcpTool(endpoint: string, name: string, args: Record<string, unknown>, confirmed: boolean) {
  const tools = await listMcpTools(endpoint);
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error('Tool is not available on this MCP server.');
  const requiresApproval = tool.annotations?.readOnlyHint !== true || tool.annotations?.destructiveHint === true || tool.annotations?.openWorldHint === true;
  if (requiresApproval && !confirmed) return { approvalRequired: true as const, tool: { name: tool.name, description: tool.description, annotations: tool.annotations }, arguments: args };
  const sessionId = await connectMcp(endpoint);
  const result = await rpc<{ content?: unknown[]; isError?: boolean }>(endpoint, 'tools/call', { name, arguments: args }, sessionId);
  return { approvalRequired: false as const, output: result.result.content ?? [], isError: result.result.isError ?? false };
}

export function endpointFingerprint(endpoint: string) { return createHash('sha256').update(endpoint).digest('hex').slice(0, 12); }
