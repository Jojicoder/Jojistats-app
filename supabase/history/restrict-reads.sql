-- Stop logged-out visitors (and unassigned accounts) from reading real team data.
--
-- After this file:
--   * Public (anyone, logged out): only the demo team (is_demo = true, "Joji Stars").
--     MLB and JBL pages read static files, not these tables, so they are not affected.
--   * Logged in: the demo team, plus only the teams assigned in user_access (and the admin: everything).
--   * Signing up alone no longer shows any real team's players or stats.
--   * NOTE: user_access rows decide who sees the real team (Junks). Check them before running.
--
-- Run restrict-reads-precheck.sql first, take a backup, then run this whole file in the
-- Supabase SQL Editor. It runs in one transaction: if the demo team is not found it stops and changes nothing.

begin;

-- 1. Mark the demo team (explicit flag, not a name check at read time).
alter table public.teams add column if not exists is_demo boolean not null default false;

-- Matches "Joji Stars" / "JojiStars" (spaces and case ignored).
update public.teams set is_demo = true where lower(replace(name, ' ', '')) = 'jojistars';

do $$
begin
  if (select count(*) from public.teams where is_demo) <> 1 then
    raise exception 'Expected exactly one demo team named Joji Stars, found %. Nothing was changed.',
      (select count(*) from public.teams where is_demo);
  end if;
end $$;

-- 2. One helper deciding what is public. SECURITY DEFINER so policies on other
--    tables can ask about teams without recursing into the teams policies.
create or replace function public.is_public_team(team_id_input bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teams t
    where t.id = team_id_input
      and t.is_demo
  );
$$;

grant execute on function public.is_public_team(bigint) to anon, authenticated;

-- 3. Drop EVERY existing read policy on the five tables (there were 3-4 duplicates
--    per table, several "using (true)"), whatever their names are today.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('teams','players','games','batting_game_stats','pitching_game_stats')
      and cmd = 'SELECT'
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- 4. Public reads: the demo team only.
create policy "read public teams" on public.teams
  for select to anon, authenticated
  using (public.is_public_team(id));

create policy "read public players" on public.players
  for select to anon, authenticated
  using (public.is_public_team(team_id));

create policy "read public games" on public.games
  for select to anon, authenticated
  using (public.is_public_team(team_id));

create policy "read public batting stats" on public.batting_game_stats
  for select to anon, authenticated
  using (exists (
    select 1 from public.games g
    where g.id = batting_game_stats.game_id and public.is_public_team(g.team_id)
  ));

create policy "read public pitching stats" on public.pitching_game_stats
  for select to anon, authenticated
  using (exists (
    select 1 from public.games g
    where g.id = pitching_game_stats.game_id and public.is_public_team(g.team_id)
  ));

-- 5. Assigned members read their own team (has_team_access also covers the admin).
create policy "assigned read teams" on public.teams
  for select to authenticated
  using (public.has_team_access(id));

create policy "assigned read players" on public.players
  for select to authenticated
  using (public.has_team_access(team_id));

create policy "assigned read games" on public.games
  for select to authenticated
  using (public.has_team_access(team_id));

create policy "assigned read batting stats" on public.batting_game_stats
  for select to authenticated
  using (exists (
    select 1 from public.games g
    where g.id = batting_game_stats.game_id and public.has_team_access(g.team_id)
  ));

create policy "assigned read pitching stats" on public.pitching_game_stats
  for select to authenticated
  using (exists (
    select 1 from public.games g
    where g.id = pitching_game_stats.game_id and public.has_team_access(g.team_id)
  ));

commit;

-- Check afterwards: only the policies above should remain as read policies.
-- select tablename, policyname, roles, cmd from pg_policies
--  where schemaname = 'public'
--    and tablename in ('teams','players','games','batting_game_stats','pitching_game_stats')
--    and cmd in ('SELECT','ALL') order by 1, 2;
