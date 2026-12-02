'use client';
import { useState } from 'react';
import { ChevronDown, ChevronRight, Check, X } from 'lucide-react';
export type ToolExecution = { id: string; name: string; arguments: Record<string, unknown>; output?: unknown; status: 'awaiting_approval' | 'completed' | 'denied' | 'error'; connectionId: string };
export function ToolExecutionCard({ execution, onUpdate }: { execution: ToolExecution; onUpdate?: (id: string, execution: ToolExecution) => void }) {
  const [open, setOpen] = useState(execution.status === 'awaiting_approval'); const [busy, setBusy] = useState(false);
  async function decide(confirmed: boolean) {
    if (!confirmed) { onUpdate?.(execution.id, { ...execution, status: 'denied' }); return; }
    setBusy(true);
    try { const response = await fetch(`/api/mcp/${execution.connectionId}/execute`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: execution.name, arguments: execution.arguments, confirmed: true }) }); const data = await response.json(); onUpdate?.(execution.id, { ...execution, output: data.output ?? data.error, status: response.ok ? 'completed' : 'error' }); }
    finally { setBusy(false); }
  }
  return <article className="tool-execution-card"><button className="tool-execution-heading" onClick={() => setOpen(!open)}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<strong>{execution.name}</strong><span>{execution.status.replace('_', ' ')}</span></button>{open && <div><h4>Arguments</h4><pre>{JSON.stringify(execution.arguments, null, 2)}</pre>{execution.output !== undefined && <><h4>Output</h4><pre>{JSON.stringify(execution.output, null, 2)}</pre></>}{execution.status === 'awaiting_approval' && <div className="mcp-approval"><strong>Approve this tool execution?</strong><p>Review the arguments before allowing this external action.</p><button disabled={busy} onClick={() => void decide(false)}><X size={14} /> Deny</button><button disabled={busy} onClick={() => void decide(true)}><Check size={14} /> Approve</button></div>}</div>}</article>;
}
