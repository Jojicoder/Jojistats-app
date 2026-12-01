#!/bin/zsh
# Monthly data backup: dump the public data, encrypt it, keep the newest 3.
# Run from the repo root:  zsh supabase/scripts/backup-data.sh
# Optional: pass an existing .sql file to encrypt instead of dumping (for tests).
set -eu
umask 077

DEST="${BACKUP_DIR:-$HOME/jojistats-backups}"
KEEP=3
STAMP=$(date +%Y-%m-%d)
OUT="$DEST/jojistats-$STAMP.sql.enc"
TMP=$(mktemp "${TMPDIR:-/tmp}/jojistats-dump.XXXXXX")
trap 'rm -f "$TMP"' EXIT

# For tests only: BACKUP_TEST_PASS skips the prompts.
PASS=()
[ -n "${BACKUP_TEST_PASS:-}" ] && PASS=(-pass env:BACKUP_TEST_PASS)

mkdir -p "$DEST"
chmod 700 "$DEST"

if [ $# -ge 1 ]; then
  cp "$1" "$TMP"
else
  npx supabase db dump --remote --data-only -f "$TMP"
fi

[ -s "$TMP" ] || { echo "The dump is empty. Nothing was saved."; exit 1; }

# Asks for a passphrase twice. Keep it in your password manager: without it the backup cannot be opened.
openssl enc -aes-256-cbc -pbkdf2 -salt "${PASS[@]}" -in "$TMP" -out "$OUT"
chmod 600 "$OUT"

# Verify the file opens before deleting anything old.
echo "Now enter the same passphrase once more to check the file opens."
openssl enc -d -aes-256-cbc -pbkdf2 "${PASS[@]}" -in "$OUT" | head -c 200 | grep -q "PostgreSQL database dump" \
  || { echo "Check failed. Old backups were kept."; exit 1; }

# Keep only the newest $KEEP backups.
ls -1t "$DEST"/jojistats-*.sql.enc | tail -n +$((KEEP + 1)) | while read -r old; do
  echo "Removing old backup: $old"
  rm -f "$old"
done

echo "Saved: $OUT"
ls -1 "$DEST"
