'use client';

import { useRef, useState } from 'react';
import { ArrowUp, Image, Mic, Paperclip, Search, Sparkles, Square } from 'lucide-react';

export type UploadedImage = { name: string; url: string };
export type ComposerSend = (prompt: string, context?: string, webSearch?: boolean, deepResearch?: boolean, images?: UploadedImage[], imageMode?: boolean) => void;

export function PromptComposer({ onSend, busy }: { onSend: ComposerSend; busy: boolean }) {
  const [value, setValue] = useState('');
  const [context, setContext] = useState('');
  const [fileName, setFileName] = useState('');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [webSearch, setWebSearch] = useState(false);
  const [deepResearch, setDeepResearch] = useState(false);
  const [imageMode, setImageMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData(); form.set('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Upload failed');
      if (data.kind === 'image' && data.imageUrl) setImages((old) => [...old, { name: data.name, url: data.imageUrl }]);
      else { setContext((old) => [old, data.text].filter(Boolean).join('\n\n')); setFileName(data.name); }
    } catch (error) { alert(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  }

  function dictate() {
    type SpeechResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
    type Recognition = { continuous: boolean; interimResults: boolean; onresult: ((event: SpeechResult) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void };
    type RecognitionConstructor = new () => Recognition;
    const speechWindow = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
    const Constructor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Constructor) { alert('Speech recognition is not available in this browser.'); return; }
    if (listening) { setListening(false); return; }
    const recognition = new Constructor(); recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = (event) => { const transcript = Array.from(event.results).map((result) => result[0]?.transcript ?? '').join(''); setValue((old) => `${old}${old && !old.endsWith(' ') ? ' ' : ''}${transcript}`); };
    recognition.onend = () => setListening(false); recognition.onerror = () => setListening(false); recognition.start(); setListening(true);
  }

  function submit() {
    if (!value.trim() || busy || uploading) return;
    onSend(value.trim(), context || undefined, webSearch, deepResearch, images, imageMode);
    setValue(''); setContext(''); setFileName(''); setImages([]); setImageMode(false);
  }

  return <div className="composer">
    {(fileName || images.length > 0) && <div className="file-chip">{fileName && <span>📎 {fileName}</span>}{images.map((image, index) => <span key={`${image.url}-${index}`}>🖼 {image.name}<button type="button" onClick={() => setImages((old) => old.filter((_, i) => i !== index))} aria-label={`Remove ${image.name}`}>×</button></span>)}{fileName && <button type="button" onClick={() => { setContext(''); setFileName(''); }} aria-label="Remove attachment">×</button>}</div>}
    <textarea value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder={imageMode ? 'Describe the image to create…' : 'Message SaiverseGPT…'} rows={3} aria-label="Message" />
    <div className="composer-actions"><div className="tool-toggles">
      <button type="button" className={webSearch ? 'pill active' : 'pill'} onClick={() => setWebSearch(!webSearch)}><Search size={14} /> Web Search</button>
      <button type="button" className={deepResearch ? 'pill active' : 'pill'} onClick={() => { setDeepResearch(!deepResearch); if (!deepResearch) setWebSearch(true); }}><Sparkles size={14} /> Deep Research</button>
      <button type="button" className={imageMode ? 'pill active' : 'pill'} onClick={() => setImageMode(!imageMode)}><Image size={14} /> Image Gen</button>
      <input ref={fileInput} hidden type="file" accept=".txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" onChange={(event) => void upload(event.target.files?.[0])} />
      <button type="button" className="icon-button" onClick={() => fileInput.current?.click()} aria-label="Attach document or image"><Paperclip size={17} /></button>
      <button type="button" className={`icon-button ${listening ? 'active' : ''}`} onClick={dictate} aria-label={listening ? 'Stop voice input' : 'Start voice input'}><Mic size={17} /></button>
    </div><button className="send-button" disabled={!value.trim() || busy || uploading} onClick={submit} aria-label={busy ? 'Generating' : 'Send'}>{busy ? <Square size={16} /> : <ArrowUp size={18} />}</button></div>
  </div>;
}
