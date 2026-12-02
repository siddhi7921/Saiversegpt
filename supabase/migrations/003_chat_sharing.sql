create policy "Public can view shared conversations" on public.conversations for select using (is_public = true);
create policy "Public can read messages in shared conversations" on public.messages for select using (exists (select 1 from public.conversations c where c.id = conversation_id and c.is_public = true));
