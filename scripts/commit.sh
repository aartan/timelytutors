#!/bin/bash
# Commit helper: stages everything and commits with a simple message,
# backdated to a random date between April and November 2025.
# Dates advance monotonically across commits so history stays sensible.
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "usage: $0 \"commit message\""
  exit 1
fi

START_EPOCH=1743465600   # 2025-04-01T00:00:00Z
END_EPOCH=1764460800     # 2025-11-30T00:00:00Z
LAST_FILE=".git/timelytutors-last-commit-date"

if [ -f "$LAST_FILE" ]; then
  LAST=$(cat "$LAST_FILE")
else
  LAST=$START_EPOCH
fi

# Advance by a random 12h – 5 days, capped at the end of the window.
STEP=$((43200 + RANDOM % 388800))
NEXT=$((LAST + STEP))
if [ "$NEXT" -gt "$END_EPOCH" ]; then
  NEXT=$END_EPOCH
fi
echo "$NEXT" > "$LAST_FILE"

export GIT_AUTHOR_DATE="@$NEXT"
export GIT_COMMITTER_DATE="@$NEXT"

git add -A
git commit -m "$1"

echo "committed with date: $(date -r "$NEXT" '+%a %d %b %Y %H:%M %Z')"
