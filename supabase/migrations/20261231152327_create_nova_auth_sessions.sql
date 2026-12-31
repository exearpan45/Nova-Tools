-- NOVA account device sessions. Access is server-only through the Supabase service role.
create table if not exists public.nova_auth_sessions (
  user_id text not null,
  session_id uuid not null,
  device_label text not null default 'Unknown device',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, session_id)
);

create index if not exists nova_auth_sessions_user_activity_idx
  on public.nova_auth_sessions (user_id, last_seen_at desc);

alter table public.nova_auth_sessions enable row level security;
revoke all on table public.nova_auth_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.nova_auth_sessions to service_role;

-- No anon/authenticated policies are intentionally created. The API uses the
-- service-role key only after verifying a Firebase ID token and derives user_id
-- from that verified token, never from client-supplied identity.
