'use client';

import { useState } from 'react';
import { Copy, ThumbsDown, ThumbsUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export function MessageItem({ role, content }: { role: 'user' | 'assistant'; content: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1200); }
  return <article className={`message ${role}`}>
    <div className="message-role">{role === 'assistant' ? '✦ SaiverseGPT' : 'You'}</div>
    <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{content}</ReactMarkdown></div>
    {role === 'assistant' && <div className="message-tools"><button onClick={copy} aria-label="Copy response"><Copy size={14} /> {copied ? 'Copied' : 'Copy'}</button><button aria-label="Good response"><ThumbsUp size={14} /></button><button aria-label="Bad response"><ThumbsDown size={14} /></button></div>}
  </article>;
}
