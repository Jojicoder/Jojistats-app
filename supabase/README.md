# Database

Postgres on Supabase.

## Tables

```
teams
 ├─ players        (one row per player per season)
 │    ├─ batting_game_stats
 │    └─ pitching_game_stats
 ├─ games
 │    ├─ batting_game_stats
 │    └─ pitching_game_stats
 └─ user_access    (email → team, player, role)

profiles           (avatar and season goals, one per auth user)
contact_messages
```

## Current schema

The live database is the source of truth. The SQL files here do **not** create
the core tables and cannot rebuild the database from scratch. To export the
current schema (read only; needs Docker and `npx supabase link`):

```bash
npx supabase db dump --remote -f supabase/schema.sql
```

## Folders

| Folder | What is in it |
|---|---|
| `history/` | Changes that were written for this database, kept for reference. Do not re-run them as a set. |
| `scripts/` | One-off maintenance, run by hand in the SQL Editor after a backup. |
| `functions/` | Edge functions (none at the moment). |

This is deliberately not called `migrations/`: the Supabase CLI treats that
folder as an ordered, replayable history, which these files are not.

## Scripts

- `scripts/fix-game-match-numbers.sql` renumbers games within each team season.
- `scripts/reset-id-sequences.sql` renumbers every numeric id. **Destructive,
  and likely to fail now:** several id columns are `GENERATED ALWAYS`, which
  rejects direct updates.
