'use client';
import { MessageItem } from '@/components/chat/MessageItem';
export function SharedThread({ conversation, messages }: { conversation: { id: string; title: string }; messages: Array<{ id: string; role: 'user' | 'assistant'; content: string }> }) {
  return <main className="share-page"><a href="/">✦ SaiverseGPT</a><h1>{conversation.title}</h1><section className="shared-messages">{messages.map((message) => <MessageItem key={message.id} role={message.role} content={message.content} readOnly />)}</section><a className="primary-button" href={`/login?shared=${encodeURIComponent(conversation.id)}`}>Continue in SaiverseGPT</a></main>;
}
