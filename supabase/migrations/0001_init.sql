-- Kênh Live: initial schema. Run once in the Supabase SQL editor (or via `supabase db push --remote --yes`).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table public.artists (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique check (handle = lower(handle)),
  display_name text not null,
  avatar_url text,
  x_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.permission_proofs (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists(id),
  image_path text not null,
  note text,
  uploaded_by text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index permission_proofs_artist_idx on public.permission_proofs (artist_id);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('uma_jp', 'uma_en', 'artist')),
  artist_id uuid references public.artists(id),
  tweet_id text,
  tweet_url text,
  author_handle text,
  text_original text not null default '',
  text_vi text,
  translation_status text not null default 'pending'
    check (translation_status in ('pending', 'done', 'failed')),
  media jsonb not null default '[]'::jsonb,
  posted_at timestamptz,
  added_by text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index posts_tweet_id_uniq on public.posts (tweet_id) where tweet_id is not null;
create index posts_posted_at_idx on public.posts (posted_at desc);

create table public.passcode_failures (
  ip text not null,
  at timestamptz not null default now()
);
create index passcode_failures_ip_at_idx on public.passcode_failures (ip, at);

-- ---------------------------------------------------------------- summary view
-- Owned by postgres and deliberately NOT security_invoker: anon cannot read
-- permission_proofs, but may read these aggregated counts (no image paths).
create view public.artist_summary as
select
  a.id,
  a.handle,
  a.display_name,
  a.avatar_url,
  a.x_url,
  a.created_at,
  a.updated_at,
  a.deleted_at,
  count(p.id) filter (where p.deleted_at is null) as proof_count,
  max(p.created_at) filter (where p.deleted_at is null) as last_proof_at
from public.artists a
left join public.permission_proofs p on p.artist_id = a.id
where a.deleted_at is null
group by a.id;

-- ---------------------------------------------------------------- RLS
alter table public.artists enable row level security;
alter table public.permission_proofs enable row level security;
alter table public.posts enable row level security;
alter table public.passcode_failures enable row level security;

create policy artists_anon_select on public.artists
  for select to anon using (deleted_at is null);
create policy posts_anon_select on public.posts
  for select to anon using (deleted_at is null);
-- permission_proofs and passcode_failures: no policies => anon/authenticated denied.
-- All writes go through Edge Functions using the service role (bypasses RLS).

revoke all on public.artists, public.permission_proofs, public.posts, public.passcode_failures from anon, authenticated;
revoke all on public.artist_summary from anon, authenticated;
grant select on public.artists, public.posts to anon;
grant select on public.artist_summary to anon;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', false)
on conflict (id) do nothing;
