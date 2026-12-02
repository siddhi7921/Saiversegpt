'use client';

import { useRef, useState } from 'react';
import { ArrowUp, Paperclip, Search, Sparkles, Square } from 'lucide-react';

export function PromptComposer({ onSend, busy }: { onSend: (prompt: string, context?: string, webSearch?: boolean) => void; busy: boolean }) {
  const [value, setValue] = useState('');
  const [context, setContext] = useState('');
  const [fileName, setFileName] = useState('');
  const [webSearch, setWebSearch] = useState(false);
  const [deepResearch, setDeepResearch] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData(); form.set('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Upload failed');
      setContext(data.text); setFileName(data.name);
    } catch (error) { alert(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setUploading(false); }
  }
  function submit() {
    if (!value.trim() || busy || uploading) return;
    onSend(value.trim(), context, webSearch || deepResearch);
    setValue(''); setContext(''); setFileName('');
  }
  return <div className="composer">
    {fileName && <div className="file-chip">📎 {fileName}<button onClick={() => { setContext(''); setFileName(''); }}>×</button></div>}
    <textarea value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder="Message SaiverseGPT…" rows={3} aria-label="Message" />
    <div className="composer-actions">
      <div className="tool-toggles">
        <button className={webSearch ? 'pill active' : 'pill'} onClick={() => setWebSearch(!webSearch)}><Search size={14} /> Web Search</button>
        <button className={deepResearch ? 'pill active' : 'pill'} onClick={() => { setDeepResearch(!deepResearch); if (!deepResearch) setWebSearch(true); }}><Sparkles size={14} /> Deep Research</button>
        <input ref={fileInput} hidden type="file" accept=".txt,.md,.csv,.pdf" onChange={(event) => upload(event.target.files?.[0])} />
        <button className="icon-button" onClick={() => fileInput.current?.click()} aria-label="Attach document"><Paperclip size={17} /></button>
      </div>
      <button className="send-button" disabled={!value.trim() || busy || uploading} onClick={submit} aria-label={busy ? 'Generating' : 'Send'}>{busy ? <Square size={16} /> : <ArrowUp size={18} />}</button>
    </div>
  </div>;
}
