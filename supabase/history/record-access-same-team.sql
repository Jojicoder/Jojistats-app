-- A recorder or manager could add stats for another team's player to their own
-- team's game, because has_record_access() never checked that the player
-- belongs to the team. Now it does. The admin is not affected.
-- Safe to run more than once. Run in the Supabase SQL Editor.
--
-- Check first for rows that already mix teams (expected: none):
--   select 'batting' as kind, s.id from public.batting_game_stats s
--     join public.games g on g.id = s.game_id
--     join public.players p on p.id = s.player_id
--    where p.team_id <> g.team_id
--   union all
--   select 'pitching', s.id from public.pitching_game_stats s
--     join public.games g on g.id = s.game_id
--     join public.players p on p.id = s.player_id
--    where p.team_id <> g.team_id;
create or replace function public.has_record_access(team_id_input bigint, player_id_input bigint)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_access ua
    join public.players p on p.id = player_id_input and p.team_id = team_id_input
    where lower(ua.email) = lower(auth.email())
      and ua.is_active = true
      and ua.team_id = team_id_input
      and (
        ua.role in ('recorder', 'manager')
        or (ua.role = 'player' and ua.player_id = player_id_input)
      )
  )
  or lower(auth.email()) = 'admin@jojistats.com';
$$;
