-- Who can read and change what. Run with supabase/scripts/test-rls.sh.
-- All names and addresses here are made up.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Fixtures ------------------------------------------------------------------
-- The demo team "Joji Stars" already exists (inserted before restrict-reads).
insert into teams (name) values ('Home'), ('Rival');

create temp table ids as
select
  (select id from teams where name = 'Joji Stars') as demo,
  (select id from teams where name = 'Home') as home,
  (select id from teams where name = 'Rival') as rival;

insert into players (team_id, name)
select demo, 'Demo One' from ids
union all select home, 'Home Own' from ids
union all select home, 'Home Mate' from ids
union all select rival, 'Rival One' from ids;

insert into games (team_id, game_date, opponent_name, season_year, match_number)
select id, date '2026-04-01', 'X', 2026, 1 from teams;

insert into batting_game_stats (game_id, player_id, batting_order)
select g.id, p.id, 1 from games g join players p on p.team_id = g.team_id;

insert into pitching_game_stats (game_id, player_id)
select g.id, p.id from games g join players p on p.team_id = g.team_id;

insert into user_access (email, team_id, player_id, role, is_active)
select 'player@test.invalid', home, (select id from players where name = 'Home Own'), 'player', true from ids
union all select 'recorder@test.invalid', home, (select id from players where name = 'Home Own'), 'recorder', true from ids
union all select 'rival@test.invalid', rival, (select id from players where name = 'Rival One'), 'manager', true from ids
union all select 'former@test.invalid', home, (select id from players where name = 'Home Mate'), 'manager', false from ids;

create temp table ref as
select ids.*,
  (select id from players where name = 'Home Own') as own_player,
  (select id from players where name = 'Home Mate') as mate_player,
  (select id from players where name = 'Rival One') as rival_player,
  (select id from games where team_id = ids.home) as home_game,
  (select id from games where team_id = ids.rival) as rival_game
from ids;
grant select on ref to anon, authenticated;

-- Become a logged-in user with this email, as the API would.
create function pg_temp.login(address text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('email', address, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.email', address, true);
$$;
create function pg_temp.visible_teams() returns text language sql as $$
  select coalesce(string_agg(name, ',' order by name), '') from public.teams;
$$;

-- 1. Logged out -------------------------------------------------------------
set local role anon;

select is(pg_temp.visible_teams(), 'Joji Stars', 'anon: only the demo team');
select is((select count(*)::int from players), 1, 'anon: only demo players');
select is((select count(*)::int from games), 1, 'anon: only demo games');
select is((select count(*)::int from batting_game_stats), 1, 'anon: only demo batting');
select is((select count(*)::int from pitching_game_stats), 1, 'anon: only demo pitching');
select throws_ok($$insert into teams (name) values ('spam')$$, '42501', null, 'anon: cannot add a team');
select throws_ok($$update players set name = 'x'$$, '42501', null, 'anon: cannot edit players');
select throws_ok($$delete from games$$, '42501', null, 'anon: cannot delete games');
select throws_ok($$select * from user_access$$, '42501', null, 'anon: cannot read access rows');
select throws_ok($$select * from profiles$$, '42501', null, 'anon: cannot read profiles');
select lives_ok($$insert into contact_messages (name, email, message) values ('a', 'a@test.invalid', '1')$$, 'anon: can send a message');
select lives_ok($$insert into contact_messages (name, email, message) values ('a', 'a@test.invalid', '2')$$, 'anon: second message');
select lives_ok($$insert into contact_messages (name, email, message) values ('a', 'a@test.invalid', '3')$$, 'anon: third message');
select throws_ok($$insert into contact_messages (name, email, message) values ('a', 'a@test.invalid', '4')$$, 'P0001', null, 'anon: fourth message in an hour is refused');

-- 2. Signed up, not assigned to any team ------------------------------------
select pg_temp.login('nobody@test.invalid');

select is(pg_temp.visible_teams(), 'Joji Stars', 'unassigned: only the demo team');
select is((select count(*)::int from players), 1, 'unassigned: only demo players');
select is_empty($$select * from user_access$$, 'unassigned: sees no access rows');
select is_empty($$select * from contact_messages$$, 'unassigned: cannot read messages');
select throws_ok($$insert into games (team_id, game_date, opponent_name, season_year, match_number)
  select home, date '2026-05-01', 'Y', 2026, 2 from ref$$, '42501', null, 'unassigned: cannot add a game');
select throws_ok($$insert into user_access (email, team_id, player_id, role)
  select 'nobody@test.invalid', home, own_player, 'manager' from ref$$, '42501', null, 'unassigned: cannot grant access to self');

-- Deactivated access is the same as none.
select pg_temp.login('former@test.invalid');
select is(pg_temp.visible_teams(), 'Joji Stars', 'deactivated: only the demo team');

-- 3. Player -----------------------------------------------------------------
select pg_temp.login('player@test.invalid');

select is(pg_temp.visible_teams(), 'Home,Joji Stars', 'player: own team and demo');
select isnt_empty($$update batting_game_stats set ab = 3
  where player_id = (select own_player from ref) returning 1$$, 'player: can edit own stats');
select is_empty($$update batting_game_stats set ab = 9
  where player_id = (select mate_player from ref) returning 1$$, 'player: cannot edit a teammate''s stats');
select throws_ok($$update batting_game_stats set player_id = (select mate_player from ref)
  where player_id = (select own_player from ref)$$, '42501', null, 'player: cannot hand own row to a teammate');
select throws_ok($$insert into games (team_id, game_date, opponent_name, season_year, match_number)
  select home, date '2026-05-01', 'Y', 2026, 2 from ref$$, '42501', null, 'player: cannot add a game');
select is_empty($$update players set name = 'x' returning 1$$, 'player: cannot edit players');
select is_empty($$update user_access set role = 'manager' returning 1$$, 'player: cannot raise own role');

-- 4. Recorder ---------------------------------------------------------------
select pg_temp.login('recorder@test.invalid');

select lives_ok($$insert into games (team_id, game_date, opponent_name, season_year, match_number)
  select home, date '2026-05-01', 'Y', 2026, 2 from ref$$, 'recorder: can add a game for own team');
select isnt_empty($$update batting_game_stats set ab = 4
  where player_id = (select mate_player from ref) returning 1$$, 'recorder: can edit teammates'' stats');
select throws_ok($$insert into games (team_id, game_date, opponent_name, season_year, match_number)
  select rival, date '2026-05-01', 'Y', 2026, 2 from ref$$, '42501', null, 'recorder: cannot add a game for another team');
select throws_ok($$update games set team_id = (select rival from ref)
  where id = (select home_game from ref)$$, '42501', null, 'recorder: cannot move a game to another team');
select is_empty($$delete from games where id = (select rival_game from ref) returning 1$$, 'recorder: cannot delete another team''s game');
select throws_ok($$insert into batting_game_stats (game_id, player_id, batting_order)
  select home_game, rival_player, 9 from ref$$, '42501', null, 'recorder: cannot record another team''s player');
select throws_ok($$insert into pitching_game_stats (game_id, player_id)
  select home_game, rival_player from ref$$, '42501', null, 'recorder: cannot record another team''s pitcher');

-- 5. Manager of another team ------------------------------------------------
select pg_temp.login('rival@test.invalid');

select is(pg_temp.visible_teams(), 'Joji Stars,Rival', 'other team: cannot see Home');
select is_empty($$update games set memo = 'x' where id = (select home_game from ref) returning 1$$, 'other team: cannot edit Home games');
select is_empty($$delete from batting_game_stats where game_id = (select home_game from ref) returning 1$$, 'other team: cannot delete Home stats');
select throws_ok($$insert into batting_game_stats (game_id, player_id, batting_order)
  select home_game, own_player, 9 from ref$$, '42501', null, 'other team: cannot add Home stats');

-- 6. Admin ------------------------------------------------------------------
select pg_temp.login('admin@jojistats.com');

select is(pg_temp.visible_teams(), 'Home,Joji Stars,Rival', 'admin: every team');
select isnt_empty($$select * from contact_messages$$, 'admin: can read messages');
select isnt_empty($$select * from user_access$$, 'admin: can read access rows');

select * from finish();
rollback;
