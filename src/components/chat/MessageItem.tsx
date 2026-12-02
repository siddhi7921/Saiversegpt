'use client';

import { useState } from 'react';
import { Copy, Download, RefreshCw, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { ToolExecution, ToolExecutionCard } from '@/components/chat/ToolExecutionCard';
import 'katex/dist/katex.min.css';

export function MessageItem({ role, content, images = [], onRegenerateImage, toolExecutions = [], onToolExecutionUpdate }: { role: 'user' | 'assistant'; content: string; images?: string[]; onRegenerateImage?: () => void; toolExecutions?: ToolExecution[]; onToolExecutionUpdate?: (id: string, execution: ToolExecution) => void }) {
  const [copied, setCopied] = useState(false); const [speaking, setSpeaking] = useState(false);
  async function copy() { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1200); }
  function toggleSpeech() { if (!('speechSynthesis' in window)) return; if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; } const utterance = new SpeechSynthesisUtterance(content); utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false); setSpeaking(true); window.speechSynthesis.speak(utterance); }
  return <article className={`message ${role}`}><div className="message-role">{role === 'assistant' ? '✦ SaiverseGPT' : 'You'}</div>{content && <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{content}</ReactMarkdown></div>}{images.length > 0 && <div className="generated-images">{images.map((src, index) => <figure key={`${src.slice(0, 80)}-${index}`}><img src={src} alt={`Generated image ${index + 1}`} /><figcaption><a href={src} download>Download</a>{onRegenerateImage && <button onClick={onRegenerateImage}><RefreshCw size={13} /> Regenerate</button>}</figcaption></figure>)}</div>}{role === 'assistant' && toolExecutions.map((execution) => <ToolExecutionCard key={execution.id} execution={execution} onUpdate={onToolExecutionUpdate} />)}{role === 'assistant' && <div className="message-tools"><button onClick={() => void copy()} aria-label="Copy response"><Copy size={14} /> {copied ? 'Copied' : 'Copy'}</button><button onClick={toggleSpeech} aria-label="Read aloud"><Volume2 size={14} /> {speaking ? 'Stop' : 'Read aloud'}</button><button aria-label="Good response"><ThumbsUp size={14} /></button><button aria-label="Bad response"><ThumbsDown size={14} /></button></div>}</article>;
}
