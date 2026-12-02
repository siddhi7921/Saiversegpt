'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_AGENTS } from '@/lib/ai/agents';
import { MessageItem } from '@/components/chat/MessageItem';
import { PromptComposer } from '@/components/chat/PromptComposer';
import { AgentModal } from '@/components/modals/AgentModal';
import { SettingsModal } from '@/components/modals/SettingsModal';
import { UpgradeModal } from '@/components/modals/UpgradeModal';
import { CanvasPanel } from '@/components/canvas/CanvasPanel';
import { MODEL_OPTIONS } from '@/lib/ai/models';
import type { ChatMessage } from '@/types/database';

type Conversation = { id: string; title: string; is_pinned: boolean; updated_at: string; model_id?: string; agent_id?: string | null };
type Agent = { id?: string; name: string; description: string; system_prompt: string; icon: string };
const GUEST_KEY = 'saiverse-chat';

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [model, setModel] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [guestCount, setGuestCount] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [agentModal, setAgentModal] = useState(false);
  const [settings, setSettings] = useState(false);
  const [upgrade, setUpgrade] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([...DEFAULT_AGENTS]);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [canvas, setCanvas] = useState<{ code: string; language: string } | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const supabase = useMemo(() => {
    try { return createClient(); } catch { return null; }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('saiverse-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
    const count = Number(localStorage.getItem('saiverse-guest-count') ?? 0);
    setGuestCount(Number.isFinite(count) ? count : 0);
    try { const saved = JSON.parse(localStorage.getItem(GUEST_KEY) ?? '[]'); if (Array.isArray(saved)) setMessages(saved); } catch { /* Ignore malformed local data. */ }
    void initialize();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('saiverse-theme', theme); }, [theme]);
  useEffect(() => { if (!userId) localStorage.setItem(GUEST_KEY, JSON.stringify(messages)); }, [messages, userId]);

  async function initialize() {
    if (!supabase) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    const [chatList, customAgents] = await Promise.all([
      supabase.from('conversations').select('id,title,is_pinned,updated_at,model_id,agent_id').order('updated_at', { ascending: false }),
      supabase.from('agents').select('id,name,description,system_prompt,icon').eq('user_id', user.id).eq('is_system', false),
    ]);
    if (chatList.data) setConversations(chatList.data);
    if (customAgents.data) setAgents([...DEFAULT_AGENTS, ...customAgents.data]);
    const local = JSON.parse(localStorage.getItem(GUEST_KEY) ?? '[]') as ChatMessage[];
    if (local.length) {
      const created = await supabase.from('conversations').insert({ user_id: user.id, title: local.find((m) => m.role === 'user')?.content.slice(0, 60) || 'Imported guest chat', model_id: 'google/gemini-2.5-flash' }).select('id,title,is_pinned,updated_at,model_id,agent_id').single();
      if (created.data) {
        const rows = local.filter((m) => m.content).map((m) => ({ conversation_id: created.data.id, role: m.role, content: m.content }));
        if (rows.length) await supabase.from('messages').insert(rows);
        setConversations((old) => [created.data!, ...old]); setConversationId(created.data.id); setMessages(local);
        localStorage.removeItem(GUEST_KEY); localStorage.setItem('saiverse-guest-count', '0'); setGuestCount(0);
      }
    }
  }

  async function refreshConversations() {
    if (!supabase || !userId) return;
    const { data } = await supabase.from('conversations').select('id,title,is_pinned,updated_at,model_id,agent_id').order('updated_at', { ascending: false });
    if (data) setConversations(data);
  }

  async function openConversation(item: Conversation) {
    setConversationId(item.id); setModel(item.model_id ?? 'auto'); setError('');
    if (!supabase) return;
    const { data } = await supabase.from('messages').select('id,role,content,model_used,created_at').eq('conversation_id', item.id).order('created_at');
    setMessages((data ?? []) as ChatMessage[]);
    setAgent(agents.find((a) => a.id === item.agent_id) ?? null);
  }

  async function newChat(selectedAgent?: Agent) {
    setMessages([]); setConversationId(null); setAgent(selectedAgent ?? null); setError('');
    if (userId && supabase) {
      const { data } = await supabase.from('conversations').insert({ user_id: userId, title: 'New chat', model_id: model === 'auto' ? MODEL_OPTIONS[0].id : model, agent_id: selectedAgent?.id ?? null }).select('id,title,is_pinned,updated_at,model_id,agent_id').single();
      if (data) { setConversationId(data.id); setConversations((old) => [data, ...old]); }
    }
  }

  async function mutateConversation(id: string, values: Partial<Pick<Conversation, 'title' | 'is_pinned'>>) {
    if (!supabase) return;
    const { error: updateError } = await supabase.from('conversations').update(values).eq('id', id);
    if (updateError) setError(updateError.message); else await refreshConversations();
  }

  async function deleteConversation(id: string) {
    if (!supabase || !window.confirm('Delete this conversation? This cannot be undone.')) return;
    const { error: deleteError } = await supabase.from('conversations').delete().eq('id', id);
    if (deleteError) setError(deleteError.message);
    else { if (conversationId === id) { setConversationId(null); setMessages([]); } await refreshConversations(); }
  }

  async function send(prompt: string, context?: string, webSearch?: boolean, deepResearch?: boolean) {
    if (!userId && guestCount >= 3) { setError('Your 3-message guest trial is used. Sign in to keep chatting.'); return; }
    if (userId && !conversationId && supabase) {
      const { data, error: createError } = await supabase.from('conversations').insert({ user_id: userId, title: 'New chat', model_id: model === 'auto' ? MODEL_OPTIONS[0].id : model, agent_id: agent?.id ?? null }).select('id,title,is_pinned,updated_at,model_id,agent_id').single();
      if (createError || !data) { setError('Could not create conversation.'); return; }
      setConversationId(data.id); setConversations((old) => [data, ...old]);
      void sendInto(prompt, context, webSearch, deepResearch, data.id);
    } else void sendInto(prompt, context, webSearch, deepResearch, conversationId);
  }

  async function sendInto(prompt: string, context?: string, webSearch?: boolean, deepResearch?: boolean, targetId: string | null = conversationId) {
    const history = messages.map(({ role, content }) => ({ role: role as 'user' | 'assistant', content }));
    setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'user', content: prompt }, { id: crypto.randomUUID(), role: 'assistant', content: '' }]);
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, context, modelId: model, history, webSearch, deepResearch, conversationId: targetId, agentPrompt: agent?.system_prompt, memoryEnabled: localStorage.getItem('saiverse-memory-enabled') !== 'false' }) });
      if (!response.ok || !response.body) { const data = await response.json().catch(() => ({})); throw new Error(data.error ?? 'The request could not be completed.'); }
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let answer = '';
      while (true) { const { done, value } = await reader.read(); if (done) break; answer += decoder.decode(value, { stream: true }); setMessages((old) => old.map((message, index) => index === old.length - 1 ? { ...message, content: answer } : message)); }
      if (!userId) { const count = guestCount + 1; setGuestCount(count); localStorage.setItem('saiverse-guest-count', String(count)); }
      if (messages.filter((message) => message.role === 'user').length === 0 && targetId) {
        const titleResponse = await fetch('/api/title', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt }) });
        const { title } = await titleResponse.json().catch(() => ({}));
        if (title && supabase) await supabase.from('conversations').update({ title }).eq('id', targetId);
      }
      if (targetId) await refreshConversations();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Something went wrong.'); setMessages((old) => old.filter((message) => message.content)); }
    finally { setBusy(false); }
  }

  async function cloneShared(id: string) {
    if (!supabase) { setError('Sign in before cloning a shared conversation.'); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }
    const response = await fetch(`/api/conversations/${id}/clone`, { method: 'POST' });
    const body = await response.json();
    if (!response.ok) { setError(body.error ?? 'Could not clone shared chat.'); return; }
    await refreshConversations(); window.location.href = `/?conversation=${body.id}`;
  }

  const filtered = conversations.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()));
  const pinned = filtered.filter((item) => item.is_pinned);
  const recent = filtered.filter((item) => !item.is_pinned);
  return <div className={`workspace theme-${theme}`}>
    <aside className="sidebar"><div className="brand">✦ <strong>SaiverseGPT</strong></div><button className="new-chat" onClick={() => void newChat()}>＋ New chat</button>
      <input className="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chats" aria-label="Search chats" />
      <button className="sidebar-link" onClick={() => setAgentModal(true)}>Explore Agents</button>
      {userId ? <><div className="history-label">Pinned</div>{pinned.map((item) => <ChatRow key={item.id} item={item} active={item.id === conversationId} onOpen={() => void openConversation(item)} onRename={() => { setRenameId(item.id); setRenameValue(item.title); }} onPin={() => void mutateConversation(item.id, { is_pinned: false })} onDelete={() => void deleteConversation(item.id)} onShare={() => void shareChat(item.id, setError)} />)}<div className="history-label">Recent</div>{recent.map((item) => <ChatRow key={item.id} item={item} active={item.id === conversationId} onOpen={() => void openConversation(item)} onRename={() => { setRenameId(item.id); setRenameValue(item.title); }} onPin={() => void mutateConversation(item.id, { is_pinned: true })} onDelete={() => void deleteConversation(item.id)} onShare={() => void shareChat(item.id, setError)} />)}</> : <div className="history-label">Guest chat</div>}
      <div className="sidebar-bottom"><span>{userId ? 'Signed in' : `Guest trial: ${Math.max(0, 3 - guestCount)} messages left`}</span><div><button onClick={() => setSettings(true)}>Settings</button>{!userId && <a href="/login">Sign in</a>}</div></div>
    </aside>
    <main className="chat-area"><header className="chat-header"><span>{conversations.find((item) => item.id === conversationId)?.title ?? (agent?.name ?? 'Workspace')}</span><div className="header-controls"><label className="model-select-label">Model <select value={model} onChange={(event) => setModel(event.target.value)}><option value="auto">Saiverse Auto</option><optgroup label="Fast">{MODEL_OPTIONS.filter((item) => item.tier === 'fast').map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup><optgroup label="Pro Reasoning">{MODEL_OPTIONS.filter((item) => item.tier === 'pro').map((item) => <option key={item.id} value={item.id}>{item.label} · Pro</option>)}</optgroup></select></label><button onClick={() => setSettings(true)}>Settings</button></div></header>
      <div className="chat-with-canvas"><section className="conversation">{messages.length === 0 ? <div className="welcome"><div className="logo-mark">✦</div><h1>{agent ? `Chat with ${agent.name}` : 'What can I help you with?'}</h1><p>{agent?.description ?? 'Choose a model, ask a question, or start with an idea.'}</p><div className="starter-grid">{['Help me debug a coding issue', 'Teach me a difficult concept', 'Draft a compelling article', 'Analyze this data'].map((prompt) => <button key={prompt} onClick={() => void send(prompt)}>{prompt}</button>)}</div></div> : messages.map((message) => <MessageItem key={message.id} role={message.role === 'assistant' ? 'assistant' : 'user'} content={message.content} onOpenCanvas={(code, language) => setCanvas({ code, language })} />)}</section>{canvas && <CanvasPanel code={canvas.code} language={canvas.language} onClose={() => setCanvas(null)} />}</div>
      <div className="composer-wrap">{error && <div className="error-banner">{error} {error.includes('Sign in') && <a href="/login">Sign in</a>}</div>}<PromptComposer onSend={(prompt, context, webSearch, deepResearch) => void send(prompt, context, webSearch, deepResearch)} busy={busy} /><small>AI can make mistakes. Check important information.</small></div>
    </main>
    {renameId && <div className="modal-backdrop"><form className="modal-card" onSubmit={(event) => { event.preventDefault(); void mutateConversation(renameId, { title: renameValue }); setRenameId(null); }}><h2>Rename conversation</h2><input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={100} autoFocus /><div className="modal-actions"><button type="button" onClick={() => setRenameId(null)}>Cancel</button><button className="primary-button">Save</button></div></form></div>}
    {agentModal && <AgentModal agents={agents} onClose={() => setAgentModal(false)} onCreate={(created) => { setAgents((old) => [...old, created]); void newChat(created); }} onSelect={(selected) => { void newChat(selected); setAgentModal(false); }} userId={userId} />}
    {settings && <SettingsModal onClose={() => setSettings(false)} theme={theme} onThemeChange={setTheme} userId={userId} onUpgrade={() => setUpgrade(true)} />}
    {upgrade && <UpgradeModal onClose={() => setUpgrade(false)} />}
  </div>;
}

function ChatRow({ item, active, onOpen, onRename, onPin, onDelete, onShare }: { item: Conversation; active: boolean; onOpen: () => void; onRename: () => void; onPin: () => void; onDelete: () => void; onShare: () => void }) {
  return <div className={`chat-row ${active ? 'active' : ''}`}><button className="chat-row-title" onClick={onOpen}>{item.title || 'New chat'}</button><details><summary aria-label="Conversation actions">···</summary><div className="chat-menu"><button onClick={onRename}>Rename</button><button onClick={onPin}>{item.is_pinned ? 'Unpin' : 'Pin'}</button><button onClick={onShare}>Share</button><button onClick={onDelete}>Delete</button></div></details></div>;
}

async function shareChat(id: string, setError: (value: string) => void) {
  try {
    const response = await fetch(`/api/conversations/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ is_public: true }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'Could not share conversation.');
    await navigator.clipboard.writeText(`${window.location.origin}/share/${id}`);
    window.alert('Public link copied to clipboard.');
  } catch (error) { setError(error instanceof Error ? error.message : 'Could not share conversation.'); }
}
