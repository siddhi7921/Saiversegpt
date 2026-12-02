import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export default async function AdminPage() {
  const auth = await createClient(); const { data: { user } } = await auth.auth.getUser();
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!user || !user.email || !admins.includes(user.email.toLowerCase())) redirect('/');
  const db = createAdminClient(); const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [users, pro, messages, transactions] = await Promise.all([
    db.from('profiles').select('id', { count: 'exact', head: true }),
    db.from('profiles').select('id', { count: 'exact', head: true }).eq('tier', 'pro'),
    db.from('messages').select('model_used,prompt_tokens,completion_tokens').gte('created_at', since).limit(20_000),
    db.from('transactions').select('amount_cents,currency,status').eq('status', 'paid').limit(20_000),
  ]);
  const models = new Map<string, { messages: number; promptTokens: number; completionTokens: number }>();
  for (const message of messages.data ?? []) { const name = message.model_used ?? 'unknown'; const current = models.get(name) ?? { messages: 0, promptTokens: 0, completionTokens: 0 }; current.messages++; current.promptTokens += message.prompt_tokens ?? 0; current.completionTokens += message.completion_tokens ?? 0; models.set(name, current); }
  const revenue = (transactions.data ?? []).reduce((sum, item) => sum + item.amount_cents, 0);
  return <main className="admin-page"><header><a href="/">✦ SaiverseGPT</a><h1>Platform analytics</h1></header><section className="admin-metrics"><article><span>Total registered users</span><strong>{users.count ?? 0}</strong></article><article><span>Active Pro subscribers</span><strong>{pro.count ?? 0}</strong></article><article><span>Messages · last 7 days</span><strong>{messages.data?.length ?? 0}</strong></article><article><span>Recorded paid revenue</span><strong>{(revenue / 100).toLocaleString(undefined, { style: 'currency', currency: transactions.data?.[0]?.currency ?? 'USD' })}</strong></article></section><section className="admin-table"><h2>7-day token usage by model</h2><table><thead><tr><th>Model</th><th>Messages</th><th>Prompt tokens</th><th>Completion tokens</th><th>Total tokens</th></tr></thead><tbody>{Array.from(models, ([model, stats]) => <tr key={model}><td>{model}</td><td>{stats.messages}</td><td>{stats.promptTokens.toLocaleString()}</td><td>{stats.completionTokens.toLocaleString()}</td><td>{(stats.promptTokens + stats.completionTokens).toLocaleString()}</td></tr>)}</tbody></table></section></main>;
}
