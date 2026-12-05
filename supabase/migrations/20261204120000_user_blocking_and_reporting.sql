-- Guideline 1.2 (User-Generated Content) compliance: users need a way to
-- flag objectionable messages/users and to block abusive users. Blocking
-- must also notify us (the developer) of the reported behaviour and must
-- remove the blocked user from the blocker's feed instantly.

-- 1) Who has blocked whom.
create table public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  constraint blocked_users_no_self_block check (blocker_id <> blocked_id),
  constraint blocked_users_unique unique (blocker_id, blocked_id)
);

alter table public.blocked_users enable row level security;

create policy "Users can view their own blocks"
  on public.blocked_users for select
  using (auth.uid() = blocker_id);

create policy "Users can block others"
  on public.blocked_users for insert
  with check (auth.uid() = blocker_id);

create policy "Users can unblock"
  on public.blocked_users for delete
  using (auth.uid() = blocker_id);

-- 2) Flagging objectionable content/users.
create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  reason text not null,
  description text,
  status text not null default 'pending' check (status in ('pending','reviewed','resolved','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint user_reports_no_self_report check (reporter_id <> reported_user_id)
);

alter table public.user_reports enable row level security;

create policy "Users can file reports"
  on public.user_reports for insert
  with check (auth.uid() = reporter_id);

create policy "Users can view their own reports"
  on public.user_reports for select
  using (auth.uid() = reporter_id);

create policy "Admins can view all reports"
  on public.user_reports for select
  using (public.has_role(auth.uid(), 'admin'::user_role));

create policy "Admins can update reports"
  on public.user_reports for update
  using (public.has_role(auth.uid(), 'admin'::user_role));

-- 3) Notify every admin whenever a report is filed (mirrors the admin-fanout
-- pattern already used by notify_on_kyc_status_change).
create or replace function public.notify_admins_of_user_report()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
BEGIN
  INSERT INTO public.notifications (user_id, message, link_url, type, metadata)
  SELECT ur.user_id,
         'A user reported another user for: ' || NEW.reason,
         '/admin/user-reports',
         'system',
         jsonb_build_object('report_id', NEW.id, 'reported_user_id', NEW.reported_user_id, 'reporter_id', NEW.reporter_id)
  FROM public.user_roles ur
  WHERE ur.role = 'admin';
  RETURN NEW;
END;
$function$;

create trigger on_user_report_notify_admins
after insert on public.user_reports
for each row execute function public.notify_admins_of_user_report();

-- 4) Blocking someone also files a report, so the developer is notified of
-- the inappropriate behaviour behind every block (Apple guideline 1.2).
create or replace function public.file_report_on_block()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
BEGIN
  INSERT INTO public.user_reports (reporter_id, reported_user_id, reason, description, status)
  VALUES (NEW.blocker_id, NEW.blocked_id, 'blocked_user', COALESCE(NEW.reason, 'User blocked this account.'), 'pending');
  RETURN NEW;
END;
$function$;

create trigger on_block_file_report
after insert on public.blocked_users
for each row execute function public.file_report_on_block();

-- 5) Enforce the block at the message layer too (defense in depth — the UI
-- already makes a blocked conversation unreachable; this stops a stale
-- client from sending anyway): nobody can message into a conversation where
-- either party has blocked the other.
drop policy if exists "Users can create messages in their conversations" on public.messages;

create policy "Users can create messages in their conversations"
on public.messages for insert
with check (
  auth.uid() = sender_id
  and conversation_id in (
    select c.id from public.conversations c
    where c.landlord_id = auth.uid() or c.tenant_id = auth.uid()
  )
  and not exists (
    select 1
    from public.conversations c
    join public.blocked_users bu
      on (bu.blocker_id = c.landlord_id and bu.blocked_id = c.tenant_id)
      or (bu.blocker_id = c.tenant_id and bu.blocked_id = c.landlord_id)
    where c.id = messages.conversation_id
  )
);
