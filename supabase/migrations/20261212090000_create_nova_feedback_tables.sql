-- NOVA feedback storage.
-- Tool stars continue to sync into the existing public.tool_ratings table
-- through the existing submit_tool_rating RPC. These tables retain written
-- feedback and website-level feedback for the Admin Control Center.

create table if not exists public.nova_tool_feedback (
  id uuid primary key default gen_random_uuid(),
  tool_slug text not null,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  category text not null default 'general',
  visitor_hash text not null,
  device_category text not null default 'desktop',
  page_path text not null default '/',
  status text not null default 'new' check (status in ('new','reviewed','flagged','hidden')),
  internal_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nova_tool_feedback_tool_visitor_unique unique (tool_slug, visitor_hash)
);

create table if not exists public.nova_website_feedback (
  id uuid primary key default gen_random_uuid(),
  helpfulness smallint not null check (helpfulness between 1 and 5),
  reason text not null default 'other',
  comment text,
  visitor_hash text not null,
  device_category text not null default 'desktop',
  page_path text not null default '/',
  status text not null default 'new' check (status in ('new','reviewed','flagged','hidden')),
  internal_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nova_website_feedback_visitor_page_unique unique (visitor_hash, page_path)
);

create index if not exists nova_tool_feedback_created_at_idx
  on public.nova_tool_feedback (created_at desc);
create index if not exists nova_tool_feedback_tool_slug_idx
  on public.nova_tool_feedback (tool_slug);
create index if not exists nova_website_feedback_created_at_idx
  on public.nova_website_feedback (created_at desc);

alter table public.nova_tool_feedback enable row level security;
alter table public.nova_website_feedback enable row level security;

revoke all on table public.nova_tool_feedback from anon, authenticated;
revoke all on table public.nova_website_feedback from anon, authenticated;
grant select, insert, update, delete on table public.nova_tool_feedback to service_role;
grant select, insert, update, delete on table public.nova_website_feedback to service_role;

notify pgrst, 'reload schema';
