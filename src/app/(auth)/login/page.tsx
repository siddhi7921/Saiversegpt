'use client';

import { FormEvent, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState('');
  async function submit(event: FormEvent) { event.preventDefault(); setError(''); try { const client = createClient(); const { error: authError } = await client.auth.signInWithPassword({ email, password }); if (authError) throw authError; window.location.href = '/'; } catch (cause) { setError(cause instanceof Error ? cause.message : 'Authentication failed.'); } }
  async function google() { try { const client = createClient(); const { error: authError } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } }); if (authError) throw authError; } catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); } }
  return <main className="login-page"><a href="/" className="brand">✦ SaiverseGPT</a><form onSubmit={submit}><h1>Welcome back</h1><p>Sign in to continue to your workspace.</p><label>Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <div className="error-banner">{error}</div>}<button className="primary-button">Sign in</button><button type="button" className="secondary-button" onClick={google}>Continue with Google</button><p>New here? Supabase signup can be enabled in your project settings.</p></form></main>;
}
