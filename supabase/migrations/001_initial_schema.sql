-- APIDocsChat initial schema.
-- Run this in the Supabase SQL editor, or with `supabase db push`.

create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  default_language text not null default 'javascript'
);

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- Docs and chats
-- ---------------------------------------------------------------------------
create table doc_sources (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  title text not null check (char_length(title) between 1 and 160),
  source_type text not null check (source_type in ('pasted_text', 'url')),
  source_url text,
  content text not null check (char_length(content) between 1 and 200000),
  -- True when the original was longer than the plan allows and got cut.
  is_truncated boolean not null default false,
  preferred_language text not null default 'javascript'
);

create table doc_chat_sessions (
  id uuid primary key default uuid_generate_v4(),
  doc_source_id uuid not null references doc_sources(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  title text not null default 'Untitled chat',
  messages jsonb not null default '[]' check (jsonb_typeof(messages) = 'array'),
  -- Lets the history page list chats without loading every message.
  message_count integer generated always as (jsonb_array_length(messages)) stored
);

-- One row per question asked. Kept apart from the chats so that deleting a
-- chat does not hand back the questions that were spent on it.
create table question_usage (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_docs_user on doc_sources(user_id, created_at desc);
create index idx_sessions_docs on doc_chat_sessions(doc_source_id, updated_at desc);
create index idx_sessions_user on doc_chat_sessions(user_id, updated_at desc);
create index idx_usage_user on question_usage(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Plan limits
-- ---------------------------------------------------------------------------
-- The browser holds a key that can insert rows directly, so limits that only
-- live in the API routes could be skipped. Keep these numbers in step with
-- lib/plan.ts.
create or replace function enforce_doc_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select plan into v_plan from profiles where id = new.user_id;

  if coalesce(v_plan, 'free') = 'free' then
    if (select count(*) from doc_sources where user_id = new.user_id) >= 3 then
      raise exception 'doc_limit_reached';
    end if;
    if char_length(new.content) > 50000 then
      raise exception 'doc_too_long';
    end if;
  end if;
  return new;
end;
$$;

create trigger doc_sources_enforce_limits
  before insert on doc_sources
  for each row execute function enforce_doc_limits();

-- Reserve one question before calling Claude. Returns null when the month is
-- used up. The lock stops two tabs from both taking the last one.
create or replace function claim_question()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_plan text;
  v_used integer;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 1));
  select plan into v_plan from profiles where id = v_user;

  if coalesce(v_plan, 'free') = 'free' then
    select count(*) into v_used
    from question_usage
    where user_id = v_user
      and created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
    if v_used >= 20 then
      return null;
    end if;
  end if;

  insert into question_usage (user_id) values (v_user) returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function claim_question() from public, anon;
grant execute on function claim_question() to authenticated;

-- Create the chat or add to it in one statement, so two answers finishing at
-- the same moment cannot overwrite each other. Runs as the caller, so RLS
-- still applies.
create or replace function append_messages(
  p_session uuid,
  p_doc uuid,
  p_title text,
  p_messages jsonb
)
returns void
language sql
as $$
  insert into doc_chat_sessions (id, doc_source_id, user_id, title, messages)
  values (p_session, p_doc, auth.uid(), p_title, p_messages)
  on conflict (id) do update
    set messages = doc_chat_sessions.messages || excluded.messages,
        updated_at = now()
    where doc_chat_sessions.doc_source_id = excluded.doc_source_id;
$$;

revoke execute on function append_messages(uuid, uuid, text, jsonb) from public, anon;
grant execute on function append_messages(uuid, uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table profiles enable row level security;
alter table doc_sources enable row level security;
alter table doc_chat_sessions enable row level security;
alter table question_usage enable row level security;

create policy "own_profile_read" on profiles for select using (auth.uid() = id);
create policy "own_profile_update" on profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "own_docs" on doc_sources for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_sessions" on doc_chat_sessions for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from doc_sources d where d.id = doc_source_id and d.user_id = auth.uid())
  );

create policy "own_usage_read" on question_usage for select using (auth.uid() = user_id);

-- Column level rights. Nobody can upgrade their own plan, wipe their usage, or
-- grow a document past its limit after saving it.
revoke insert, update, delete on profiles from anon, authenticated;
grant update (default_language) on profiles to authenticated;

revoke update on doc_sources from anon, authenticated;
grant update (title, preferred_language) on doc_sources to authenticated;

revoke insert, update, delete on question_usage from anon, authenticated;
