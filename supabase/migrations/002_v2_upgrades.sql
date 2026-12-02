create table if not exists public.user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  fact text not null check (char_length(fact) <= 1000),
  category text not null default 'general',
  created_at timestamptz not null default now()
);
create table if not exists public.mcp_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  server_url text not null,
  auth_token_encrypted text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('razorpay','stripe')),
  provider_payment_id text not null unique,
  plan_type text not null check (plan_type in ('pro_monthly','credits_pack')),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null,
  status text not null,
  created_at timestamptz not null default now()
);
alter table public.messages add column if not exists citations jsonb not null default '[]'::jsonb;
alter table public.messages add column if not exists tool_calls jsonb not null default '[]'::jsonb;
alter table public.messages add column if not exists generated_images jsonb not null default '[]'::jsonb;

alter table public.user_memories enable row level security;
alter table public.mcp_connections enable row level security;
alter table public.transactions enable row level security;
create policy "Users manage own memories" on public.user_memories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own MCP connections" on public.mcp_connections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users read own transactions" on public.transactions for select using (auth.uid() = user_id);
