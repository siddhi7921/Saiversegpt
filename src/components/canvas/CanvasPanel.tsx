'use client';

import { useState } from 'react';
import { Copy, Download, X } from 'lucide-react';
export function CanvasPanel({ code, language, onClose }: { code: string; language: string; onClose: () => void }) {
  const [mode, setMode] = useState<'code' | 'preview'>('code'); const [width, setWidth] = useState(48);
  const html = /html|jsx|tsx/i.test(language) || /<html|<!doctype/i.test(code);
  const srcDoc = html ? code : `<pre style="white-space:pre-wrap;font:14px monospace;padding:1rem">${escapeHtml(code)}</pre>`;
  async function copy() { await navigator.clipboard.writeText(code); }
  function download() { const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); const link = document.createElement('a'); link.href = url; link.download = `saiverse-artifact.${language === 'html' ? 'html' : language || 'txt'}`; link.click(); URL.revokeObjectURL(url); }
  return <aside className="canvas-panel" style={{ width: `${width}%` }}><div className="canvas-resize" onPointerDown={(event) => { const start = event.clientX; const initial = width; (event.target as HTMLElement).setPointerCapture(event.pointerId); (event.target as HTMLElement).onpointermove = (move) => setWidth(Math.min(75, Math.max(30, initial + ((start - move.clientX) / window.innerWidth) * 100))); }} /><header><strong>Canvas</strong><div><button onClick={() => setMode('code')}>Code</button><button onClick={() => setMode('preview')}>Preview</button><button onClick={() => void copy()} aria-label="Copy"><Copy size={15} /></button><button onClick={download} aria-label="Download"><Download size={15} /></button><button onClick={onClose} aria-label="Close"><X size={16} /></button></div></header>{mode === 'code' ? <pre className="canvas-code"><code>{code}</code></pre> : <iframe title="Sandboxed artifact preview" sandbox="allow-scripts" srcDoc={srcDoc} />}</aside>;
}
function escapeHtml(text: string) { return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c); }
