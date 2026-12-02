'use client';

import { useEffect, useRef, useState } from 'react';
import { PromptComposer, type UploadedImage } from '@/components/chat/PromptComposer';
import { MessageItem } from '@/components/chat/MessageItem';
import { MODEL_OPTIONS } from '@/lib/ai/models';
import type { ChatMessage } from '@/types/database';

type ArenaResult = { model: string; text: string; loading: boolean; error?: string };
type DisplayMessage = ChatMessage & { images?: string[] };

export default function ChatPage() {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [model, setModel] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quota, setQuota] = useState(0);
  const [compare, setCompare] = useState(false);
  const [modelA, setModelA] = useState(MODEL_OPTIONS[0].id);
  const [modelB, setModelB] = useState(MODEL_OPTIONS[1].id);
  const [arena, setArena] = useState<ArenaResult[] | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const saved = JSON.parse(localStorage.getItem('saiverse-chat') ?? '[]'); if (Array.isArray(saved)) setMessages(saved); setQuota(Number(localStorage.getItem('saiverse-guest-count') ?? 0)); } catch { /* Ignore corrupt local history. */ } }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); localStorage.setItem('saiverse-chat', JSON.stringify(messages)); }, [messages]);

  async function readAIStream(response: Response, onText: (text: string) => void) {
    if (!response.ok || !response.body) { const data = await response.json().catch(() => ({})); throw new Error(data.error ?? 'The request could not be completed.'); }
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''; let answer = '';
    while (true) {
      const { done, value } = await reader.read(); buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
      const lines = buffer.split('\n'); buffer = lines.pop() ?? '';
      for (const line of lines) if (line.startsWith('0:')) { try { answer += JSON.parse(line.slice(2)) as string; onText(answer); } catch { /* Ignore malformed stream frames. */ } }
      if (done) break;
    }
    if (buffer.startsWith('0:')) { try { answer += JSON.parse(buffer.slice(2)) as string; onText(answer); } catch { /* Ignore incomplete stream frames. */ } }
    return answer;
  }

  async function send(prompt: string, context?: string, webSearch?: boolean, deepResearch?: boolean, images: UploadedImage[] = [], imageMode = false) {
    if (quota >= 3) { setError('Your 3-message guest trial is used. Sign in to keep chatting.'); return; }
    setError('');
    if (imageMode) {
      setBusy(true); setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'user', content: prompt }, { id: crypto.randomUUID(), role: 'assistant', content: 'Generating image…' }]);
      try {
        const response = await fetch('/api/image', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt }) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error ?? 'Image generation failed.');
        setMessages((old) => old.map((message, index) => index === old.length - 1 ? { ...message, content: '', images: data.images } : message));
        if (quota < 3) { const count = quota + 1; setQuota(count); localStorage.setItem('saiverse-guest-count', String(count)); }
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Image generation failed.'); setMessages((old) => old.filter((message) => message.content !== 'Generating image…')); }
      finally { setBusy(false); }
      return;
    }
    const history = messages.filter((m) => m.content).map(({ role, content }) => ({ role: role as 'user' | 'assistant', content }));
    if (compare) {
      setArena([{ model: modelA, text: '', loading: true }, { model: modelB, text: '', loading: true }]); setBusy(true);
      const run = async (target: string, index: number) => {
        try {
          const response = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, context, modelId: target, history, webSearch, deepResearch, images }) });
          const answer = await readAIStream(response, (text) => setArena((old) => old?.map((result, i) => i === index ? { ...result, text } : result) ?? null));
          setArena((old) => old?.map((result, i) => i === index ? { ...result, text: answer, loading: false } : result) ?? null);
        } catch (cause) { setArena((old) => old?.map((result, i) => i === index ? { ...result, loading: false, error: cause instanceof Error ? cause.message : 'Failed.' } : result) ?? null); }
      };
      await Promise.all([run(modelA, 0), run(modelB, 1)]); setBusy(false);
      return;
    }
    setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'user', content: prompt }, { id: crypto.randomUUID(), role: 'assistant', content: '' }]); setBusy(true);
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, context, modelId: model, history, webSearch, deepResearch, images }) });
      await readAIStream(response, (answer) => setMessages((old) => old.map((message, index) => index === old.length - 1 ? { ...message, content: answer } : message)));
      const count = quota + 1; setQuota(count); localStorage.setItem('saiverse-guest-count', String(count));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Something went wrong.'); setMessages((old) => old.filter((message) => message.content)); }
    finally { setBusy(false); }
  }

  function prefer(result: ArenaResult) {
    if (!result.text) return;
    setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'user', content: 'Compare models: selected response from ' + result.model }, { id: crypto.randomUUID(), role: 'assistant', content: result.text, model_used: result.model }]);
    setModel(result.model); setArena(null); setCompare(false);
  }
  async function regenerateImage(prompt: string, index: number) {
    const response = await fetch('/api/image', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt }) });
    const data = await response.json(); if (response.ok) setMessages((old) => old.map((message, i) => i === index ? { ...message, images: data.images } : message)); else setError(data.error ?? 'Could not regenerate image.');
  }

  return <div className="workspace">
    <aside className="sidebar"><div className="brand">✦ <strong>SaiverseGPT</strong></div><button className="new-chat" onClick={() => { setMessages([]); setArena(null); }}>＋ New chat</button><input className="search" placeholder="Search chats" aria-label="Search chats" /><button className="sidebar-link">Explore Agents</button><div className="history-label">Today</div>{messages.length > 0 && <button className="history-item">{messages.find((m) => m.role === 'user')?.content.slice(0, 28) || 'New conversation'}</button>}<div className="sidebar-bottom"><span>Guest trial: {Math.max(0, 3 - quota)} messages left</span><a href="/login">Sign in</a></div></aside>
    <main className="chat-area"><header className="chat-header"><span>Workspace</span><div className="header-controls"><label className="model-select-label">Model <select value={model} onChange={(event) => setModel(event.target.value)}><option value="auto">Saiverse Auto</option>{MODEL_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}{item.tier === 'pro' ? ' · Pro' : ''}</option>)}</select></label><button className={compare ? 'pill active' : 'pill'} onClick={() => { setCompare(!compare); setArena(null); }}>Compare</button>{compare && <><label>Model A <select value={modelA} onChange={(e) => setModelA(e.target.value)}>{MODEL_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label>Model B <select value={modelB} onChange={(e) => setModelB(e.target.value)}>{MODEL_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label></>}</div></header>
      <section className="conversation">{arena ? <div className="arena-grid">{arena.map((result, index) => <article key={`${result.model}-${index}`} className="arena-card"><header>{MODEL_OPTIONS.find((item) => item.id === result.model)?.label ?? result.model}</header>{result.error ? <p className="error-banner">{result.error}</p> : <div className="markdown">{result.text || (result.loading ? 'Generating response…' : 'No response')}</div>}<button className="primary-button" disabled={!result.text || result.loading} onClick={() => prefer(result)}>Prefer this response</button></article>)}</div> : messages.length === 0 ? <div className="welcome"><div className="logo-mark">✦</div><h1>What can I help you with?</h1><p>Choose a model, ask a question, or start with an idea.</p><div className="starter-grid">{['Help me debug a coding issue', 'Teach me a difficult concept', 'Draft a compelling article', 'Analyze this data'].map((prompt) => <button key={prompt} onClick={() => void send(prompt)}>{prompt}</button>)}</div></div> : messages.map((message, index) => <MessageItem key={message.id} role={message.role === 'assistant' ? 'assistant' : 'user'} content={message.content} images={message.images} onRegenerateImage={message.images?.length ? () => void regenerateImage(messages[index - 1]?.content ?? '', index) : undefined} />)}<div ref={endRef} /></section>
      <div className="composer-wrap">{error && <div className="error-banner">{error} {error.includes('Sign in') && <a href="/login">Sign in</a>}</div>}<PromptComposer onSend={(prompt, context, webSearch, deepResearch, images, imageMode) => void send(prompt, context, webSearch, deepResearch, images, imageMode)} busy={busy} /><small>AI can make mistakes. Check important information.</small></div>
    </main>
  </div>;
}
