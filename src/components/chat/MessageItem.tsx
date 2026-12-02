'use client';

import { useState } from 'react';
import { Copy, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export function MessageItem({ role, content, onOpenCanvas, readOnly = false }: { role: 'user' | 'assistant'; content: string; onOpenCanvas?: (code: string, language: string) => void; readOnly?: boolean }) {
  const [copied, setCopied] = useState(false); const [speaking, setSpeaking] = useState(false);
  async function copy() { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1200); }
  function toggleSpeech() { if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; } const utterance = new SpeechSynthesisUtterance(content); utterance.onend = () => setSpeaking(false); setSpeaking(true); window.speechSynthesis.speak(utterance); }
  const substantial = role === 'assistant' && (content.split('\n').length > 25 || /<!doctype html|<html|^#{1,2}\s/m.test(content));
  return <article className={`message ${role}`}><div className="message-role">{role === 'assistant' ? '✦ SaiverseGPT' : 'You'}</div><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{ code({ className, children, ...props }) { const language = /language-(\w+)/.exec(className ?? '')?.[1] ?? 'text'; const code = String(children).replace(/\n$/, ''); const block = className || code.includes('\n'); return block ? <div className="code-block"><div className="code-heading"><span>{language}</span>{onOpenCanvas && <button onClick={() => onOpenCanvas(code, language)}>Open in Canvas</button>}</div><pre><code className={className} {...props}>{children}</code></pre></div> : <code className={className} {...props}>{children}</code>; } }}>{content}</ReactMarkdown></div>{substantial && onOpenCanvas && <button className="inline-action" onClick={() => onOpenCanvas(content, /<html|<!doctype/i.test(content) ? 'html' : 'markdown')}>Open response in Canvas</button>}{role === 'assistant' && !readOnly && <div className="message-tools"><button onClick={() => void copy()} aria-label="Copy response"><Copy size={14} /> {copied ? 'Copied' : 'Copy'}</button><button onClick={toggleSpeech} aria-label="Read aloud"><Volume2 size={14} /> {speaking ? 'Stop' : 'Read aloud'}</button><button aria-label="Good response"><ThumbsUp size={14} /></button><button aria-label="Bad response"><ThumbsDown size={14} /></button></div>}</article>;
}
