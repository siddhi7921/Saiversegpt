'use client';

import { useEffect, useRef, useState } from 'react';
import { PromptComposer } from '@/components/chat/PromptComposer';
import { MessageItem } from '@/components/chat/MessageItem';
import { MODEL_OPTIONS } from '@/lib/ai/models';
import type { ChatMessage } from '@/types/database';

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [model, setModel] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quota, setQuota] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const saved = JSON.parse(localStorage.getItem('saiverse-chat') ?? '[]'); if (Array.isArray(saved)) setMessages(saved); setQuota(Number(localStorage.getItem('saiverse-guest-count') ?? 0)); } catch { /* Ignore corrupt local history. */ } }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); localStorage.setItem('saiverse-chat', JSON.stringify(messages)); }, [messages]);

  async function send(prompt: string, context?: string, webSearch?: boolean) {
    if (quota >= 3) { setError('Your 3-message guest trial is used. Sign in to keep chatting.'); return; }
    const history = messages.map(({ role, content }) => ({ role: role as 'user' | 'assistant', content }));
    const next = [...messages, { id: crypto.randomUUID(), role: 'user' as const, content: prompt }, { id: crypto.randomUUID(), role: 'assistant' as const, content: '' }];
    setMessages(next); setBusy(true); setError('');
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, context, modelId: model, history, webSearch }) });
      if (!response.ok || !response.body) { const data = await response.json().catch(() => ({})); throw new Error(data.error ?? 'The request could not be completed.'); }
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let answer = '';
      while (true) { const { done, value } = await reader.read(); if (done) break; answer += decoder.decode(value, { stream: true }); setMessages((old) => old.map((message, index) => index === old.length - 1 ? { ...message, content: answer } : message)); }
      const count = quota + 1; setQuota(count); localStorage.setItem('saiverse-guest-count', String(count));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Something went wrong.'); setMessages((old) => old.filter((message) => message.content)); }
    finally { setBusy(false); }
  }
  return <div className="workspace">
    <aside className="sidebar"><div className="brand">✦ <strong>SaiverseGPT</strong></div><button className="new-chat" onClick={() => setMessages([])}>＋ New chat</button><input className="search" placeholder="Search chats" aria-label="Search chats" /><button className="sidebar-link">Explore Agents</button><div className="history-label">Today</div>{messages.length > 0 && <button className="history-item">{messages.find((m) => m.role === 'user')?.content.slice(0, 28) || 'New conversation'}</button>}<div className="sidebar-bottom"><span>Guest trial: {Math.max(0, 3 - quota)} messages left</span><a href="/login">Sign in</a></div></aside>
    <main className="chat-area"><header className="chat-header"><span>Workspace</span><label className="model-select-label">Model <select value={model} onChange={(event) => setModel(event.target.value)}><option value="auto">Saiverse Auto</option>{MODEL_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}{item.tier === 'pro' ? ' · Pro' : ''}</option>)}</select></label></header>
      <section className="conversation">{messages.length === 0 ? <div className="welcome"><div className="logo-mark">✦</div><h1>What can I help you with?</h1><p>Choose a model, ask a question, or start with an idea.</p><div className="starter-grid">{['Help me debug a coding issue', 'Teach me a difficult concept', 'Draft a compelling article', 'Analyze this data'].map((prompt) => <button key={prompt} onClick={() => void send(prompt)}>{prompt}</button>)}</div></div> : messages.map((message) => <MessageItem key={message.id} role={message.role === 'assistant' ? 'assistant' : 'user'} content={message.content} />)}<div ref={endRef} /></section>
      <div className="composer-wrap">{error && <div className="error-banner">{error} {error.includes('Sign in') && <a href="/login">Sign in</a>}</div>}<PromptComposer onSend={(prompt, context, webSearch) => void send(prompt, context, webSearch)} busy={busy} /><small>AI can make mistakes. Check important information.</small></div>
    </main>
  </div>;
}
