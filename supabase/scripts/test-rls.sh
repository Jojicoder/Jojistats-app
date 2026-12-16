#!/usr/bin/env bash
# Row level security tests on a throwaway local database. Never touches production.
# Needs Docker and the Supabase CLI.
#
# Loads supabase/schema.sql (a dump of the old production schema) and then the
# history files that changed access rules, in the order they were applied, and
# runs supabase/tests/rls.test.sql against the result.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ ! -f "$ROOT/schema.sql" ]; then
    echo "supabase/schema.sql is missing. See supabase/README.md for how to export it." >&2
    exit 1
fi

WORK="$(mktemp -d)/jojistats-rls"
mkdir -p "$WORK"
cd "$WORK"

cleanup() {
    supabase stop --no-backup --workdir "$WORK" >/dev/null 2>&1 || true
    rm -rf "$WORK"
}

supabase init >/dev/null
trap cleanup EXIT
mkdir -p supabase/migrations supabase/tests
M=supabase/migrations

# A local database grants more by default than production does. Start from
# nothing so that only the grants in the SQL files apply.
cat > $M/20260101000000_defaults.sql <<'SQL'
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
SQL
cp "$ROOT/schema.sql" $M/20260101000001_schema.sql
cp "$ROOT/history/block-anonymous-writes.sql" $M/20260101000002_block_anonymous_writes.sql
cp "$ROOT/history/contact-limits-and-retention.sql" $M/20260101000003_contact_limits.sql
# restrict-reads.sql stops unless the demo team exists.
echo "insert into public.teams (name) values ('Joji Stars');" > $M/20260101000004_demo_team.sql
cp "$ROOT/history/restrict-reads.sql" $M/20260101000005_restrict_reads.sql
cp "$ROOT/history/record-access-same-team.sql" $M/20260101000006_record_access_same_team.sql
cp "$ROOT/tests/rls.test.sql" supabase/tests/

supabase db start
supabase test db
