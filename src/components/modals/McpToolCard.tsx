'use client';
import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react';
type Tool = { name: string; description?: string; inputSchema?: Record<string, unknown>; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint?: boolean } };
export function McpToolCard({ connectionId, tool }: { connectionId: string; tool: Tool }) {
  const [open, setOpen] = useState(false); const [args, setArgs] = useState('{}'); const [status, setStatus] = useState(''); const [pending, setPending] = useState(false); const [output, setOutput] = useState('');
  const requiresApproval = tool.annotations?.readOnlyHint !== true || tool.annotations?.destructiveHint === true || tool.annotations?.openWorldHint === true;
  async function run(confirmed: boolean) {
    setPending(true); setStatus(confirmed ? 'Running approved tool…' : 'Checking tool…');
    try {
      const parsed = JSON.parse(args) as Record<string, unknown>;
      const response = await fetch(`/api/mcp/${connectionId}/execute`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: tool.name, arguments: parsed, confirmed }) });
      const data = await response.json();
      if (response.status === 202) { setStatus('Approval required'); setOpen(true); return; }
      if (!response.ok) throw new Error(data.error ?? 'Tool execution failed');
      setStatus(data.isError ? 'Tool returned an error' : 'Completed'); setOutput(JSON.stringify(data.output, null, 2));
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Could not execute tool'); }
    finally { setPending(false); }
  }
  return <article className="mcp-tool-card"><button className="mcp-tool-heading" onClick={() => setOpen(!open)}>{open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}<strong>{tool.name}</strong><span>{status || 'MCP tool'}</span></button>{open && <div className="mcp-tool-details"><p>{tool.description}</p><label>Arguments (JSON)<textarea value={args} onChange={(event) => setArgs(event.target.value)} rows={4} /></label>{requiresApproval && !status.includes('Completed') && <div className="mcp-approval"><strong>Approval required</strong><p>This action may change data or interact with an external service. Review arguments before approving.</p><button disabled={pending} onClick={() => { setStatus('Denied'); setOpen(false); }}><X size={14} /> Deny</button><button disabled={pending} onClick={() => void run(true)}><Check size={14} /> Approve &amp; run</button></div>}<button disabled={pending || requiresApproval} onClick={() => void run(false)}>Run read-only tool</button>{output && <pre>{output}</pre>}</div>}</article>;
}
