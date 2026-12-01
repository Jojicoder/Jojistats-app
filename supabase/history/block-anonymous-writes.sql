-- Stop logged-out visitors (and unassigned users) from changing team data.
-- Reading stays public. Admin, recorder and manager policies are left in place.
-- Back up the data first, then run the whole file in the Supabase SQL Editor.

begin;

-- 1. Logged-out visitors lose every write privilege.
revoke insert, update, delete, truncate on
  public.teams,
  public.players,
  public.games,
  public.batting_game_stats,
  public.pitching_game_stats
from anon;

revoke update on
  sequence public.teams_id_seq,
  public.players_id_seq,
  public.games_id_seq,
  public.batting_game_stats_id_seq,
  public.pitching_game_stats_id_seq,
  public.user_access_id_seq
from anon;

revoke truncate on
  public.teams,
  public.players,
  public.games,
  public.batting_game_stats,
  public.pitching_game_stats
from authenticated;

-- 2. Remove the "anyone may write" policies.
drop policy if exists "anon insert teams" on public.teams;
drop policy if exists "anon update teams" on public.teams;
drop policy if exists "anon delete teams" on public.teams;
drop policy if exists "allow update teams" on public.teams;
drop policy if exists "allow_update_teams" on public.teams;

drop policy if exists "anon insert players" on public.players;
drop policy if exists "anon update players" on public.players;
drop policy if exists "anon delete players" on public.players;

drop policy if exists "anon insert games" on public.games;
drop policy if exists "anon update games" on public.games;
drop policy if exists "anon delete games" on public.games;

drop policy if exists "anon insert batting_game_stats" on public.batting_game_stats;
drop policy if exists "anon update batting_game_stats" on public.batting_game_stats;
drop policy if exists "anon delete batting_game_stats" on public.batting_game_stats;

drop policy if exists "anon insert pitching_game_stats" on public.pitching_game_stats;
drop policy if exists "anon update pitching_game_stats" on public.pitching_game_stats;
drop policy if exists "anon delete pitching_game_stats" on public.pitching_game_stats;
drop policy if exists "public can insert pitching game stats" on public.pitching_game_stats;
drop policy if exists "public can update pitching game stats" on public.pitching_game_stats;
drop policy if exists "public can delete pitching game stats" on public.pitching_game_stats;

commit;

-- 3. Check: this should return no rows.
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
  and tablename in ('teams', 'players', 'games', 'batting_game_stats', 'pitching_game_stats')
  and cmd <> 'SELECT'
  and (qual = 'true' or with_check = 'true');
