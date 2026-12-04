-- Read-only checks to run BEFORE restrict-reads.sql (Supabase SQL Editor).

-- 1. Which teams exist? (Only the one matching "Joji Stars" will stay public.)
select id, name, league, is_archived,
       (lower(replace(name, ' ', '')) = 'jojistars') as will_be_public_demo
from public.teams
order by id;

-- 1b. Who is assigned to which team (decides who can see the real team afterwards).
select team_id, role, is_active, count(*) as people
from public.user_access
group by team_id, role, is_active
order by team_id, role;

-- 2. All current read policies on the five tables (these are replaced by restrict-reads.sql).
select tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('teams','players','games','batting_game_stats','pitching_game_stats')
  and cmd in ('SELECT','ALL')
order by tablename, policyname;
