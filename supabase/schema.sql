create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  tier text not null default 'free' check (tier in ('free','pro')),
  credits integer not null default 10 check (credits >= 0),
  daily_message_count integer not null default 0 check (daily_message_count >= 0),
  last_quota_reset timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  system_prompt text not null,
  icon text not null default '✨',
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New chat',
  model_id text not null default 'google/gemini-2.5-flash',
  agent_id uuid references public.agents(id) on delete set null,
  is_pinned boolean not null default false,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  model_used text,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "Users read agents" on public.agents for select using (is_system or auth.uid() = user_id);
create policy "Users manage own agents" on public.agents for all using (auth.uid() = user_id and not is_system) with check (auth.uid() = user_id and not is_system);
create policy "Users manage own conversations" on public.conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users access messages in own conversations" on public.messages for all using (exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid())) with check (exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid()));

create or replace function public.consume_daily_message(p_user_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare current_profile public.profiles%rowtype;
begin
  if auth.uid() is distinct from p_user_id then raise exception 'not authorized'; end if;
  select * into current_profile from public.profiles where id = p_user_id for update;
  if not found then return false; end if;
  if current_profile.last_quota_reset::date < current_date then
    update public.profiles set daily_message_count = 0, last_quota_reset = now() where id = p_user_id;
    current_profile.daily_message_count := 0;
  end if;
  if current_profile.tier = 'pro' then
    update public.profiles set daily_message_count = daily_message_count + 1 where id = p_user_id;
    return true;
  end if;
  if current_profile.daily_message_count >= 20 then return false; end if;
  update public.profiles set daily_message_count = daily_message_count + 1 where id = p_user_id;
  return true;
end; $$;
revoke all on function public.consume_daily_message(uuid) from public;
grant execute on function public.consume_daily_message(uuid) to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id,email,full_name,avatar_url) values (new.id,new.email,new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'avatar_url') on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
