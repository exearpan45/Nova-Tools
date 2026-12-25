-- Harden the public rating RPCs without changing their data contract.
-- Only the server-side API (service_role) may execute these functions.

create or replace function public.get_tool_rating_stats(
  p_tool_slug text,
  p_voter_id_hash text
)
returns table (
  average_rating numeric,
  rating_count bigint,
  user_rating smallint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if p_tool_slug is null
     or p_tool_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or length(p_tool_slug) > 100
     or p_voter_id_hash is null
     or p_voter_id_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid rating lookup input' using errcode = '22023';
  end if;

  return query
  select
    coalesce(round(avg(r.rating)::numeric, 1), 0::numeric),
    count(*)::bigint,
    coalesce(max(r.rating) filter (
      where r.voter_id_hash = p_voter_id_hash
    ), 0)::smallint
  from public.tool_ratings as r
  where r.tool_slug = p_tool_slug;
end;
$function$;

create or replace function public.submit_tool_rating(
  p_tool_slug text,
  p_rating smallint,
  p_voter_id_hash text
)
returns table (
  average_rating numeric,
  rating_count bigint,
  user_rating smallint
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_tool_slug is null
     or p_tool_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or length(p_tool_slug) > 100
     or p_rating is null
     or p_rating < 1
     or p_rating > 5
     or p_voter_id_hash is null
     or p_voter_id_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid rating input' using errcode = '22023';
  end if;

  insert into public.tool_ratings (
    tool_slug, rating, voter_id_hash, updated_at
  )
  values (p_tool_slug, p_rating, p_voter_id_hash, now())
  on conflict (tool_slug, voter_id_hash)
  do update set
    rating = excluded.rating,
    updated_at = now();

  return query
  select
    coalesce(round(avg(r.rating)::numeric, 1), 0::numeric),
    count(*)::bigint,
    coalesce(max(r.rating) filter (
      where r.voter_id_hash = p_voter_id_hash
    ), 0)::smallint
  from public.tool_ratings as r
  where r.tool_slug = p_tool_slug;
end;
$function$;

revoke all on function public.get_tool_rating_stats(text, text) from public, anon, authenticated;
revoke all on function public.submit_tool_rating(text, smallint, text) from public, anon, authenticated;
grant execute on function public.get_tool_rating_stats(text, text) to service_role;
grant execute on function public.submit_tool_rating(text, smallint, text) to service_role;

notify pgrst, 'reload schema';
