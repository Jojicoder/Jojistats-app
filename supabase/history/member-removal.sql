-- Leaving / removal procedure helpers (admin only). Safe to run more than once.
-- Run in the Supabase SQL Editor. See docs/retention.md for the full steps.

-- Anonymize a player who left: removes the name and jersey number, keeps the stats,
-- archives the player and deletes the access rows that point to them.
create or replace function public.anonymize_player(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_players integer;
  n_access integer;
begin
  if not (
    lower(coalesce(auth.email(), '')) = 'admin@jojistats.com'
    or (auth.email() is null and session_user in ('postgres', 'supabase_admin'))
  ) then
    raise exception 'Admin only.' using errcode = '42501';
  end if;

  update public.players
  set name = 'Former player #' || id,
      jersey_number = null,
      is_archived = true
  where id = p_player_id;
  get diagnostics n_players = row_count;

  delete from public.user_access where player_id = p_player_id;
  get diagnostics n_access = row_count;

  return jsonb_build_object('players_anonymized', n_players, 'access_rows_deleted', n_access);
end;
$$;

-- Remove everything the database holds about a login email, except the Auth account itself
-- (delete that in Dashboard > Authentication > Users; the profile goes with it).
create or replace function public.remove_member_access(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_access integer;
  n_contact integer;
begin
  if not (
    lower(coalesce(auth.email(), '')) = 'admin@jojistats.com'
    or (auth.email() is null and session_user in ('postgres', 'supabase_admin'))
  ) then
    raise exception 'Admin only.' using errcode = '42501';
  end if;

  if lower(trim(p_email)) = 'admin@jojistats.com' then
    raise exception 'Refusing to remove the admin account.';
  end if;

  delete from public.user_access where lower(email) = lower(trim(p_email));
  get diagnostics n_access = row_count;

  delete from public.contact_messages where lower(email) = lower(trim(p_email));
  get diagnostics n_contact = row_count;

  return jsonb_build_object('access_rows_deleted', n_access, 'contact_messages_deleted', n_contact);
end;
$$;

revoke all on function public.anonymize_player(bigint) from public, anon;
revoke all on function public.remove_member_access(text) from public, anon;
grant execute on function public.anonymize_player(bigint) to authenticated;
grant execute on function public.remove_member_access(text) to authenticated;
