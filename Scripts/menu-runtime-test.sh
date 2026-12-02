#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher.log

rm -f "$LOG_FILE"
osascript -l JavaScript "$ROOT/Resources/EnvSwitcher.js" >/tmp/envswitcher.out 2>&1 &
APP_PID=$!
sleep 3
kill "$APP_PID" 2>/dev/null || true
wait "$APP_PID" 2>/dev/null || true

if ! grep -q 'MENU_ITEMS=' "$LOG_FILE"; then
    echo 'Missing menu runtime log' >&2
    exit 1
fi

TITLE_LINE=$(grep 'MENU_TITLE=' "$LOG_FILE" || true)
TITLE=${TITLE_LINE#*MENU_TITLE=}
if [[ -z "$TITLE_LINE" || "$TITLE_LINE" == *'[id '* ]]; then
    echo 'Invalid menu title' >&2
    exit 1
fi

if [[ "$TITLE" != JDK* || "$TITLE" != *' / Maven '* ]]; then
    echo 'Menu title does not show current environments' >&2
    exit 1
fi

if ! grep -q 'CURRENT_STATE=' "$LOG_FILE"; then
    echo 'Missing current state in menu' >&2
    exit 1
fi

if ! grep -q 'MAVEN_TARGET=/usr/local/maven/conf/settings.xml' "$LOG_FILE"; then
    echo 'Maven is not using the system settings.xml' >&2
    exit 1
fi

grep -E 'MENU_(ITEMS|TITLE|CURRENT_STATE)=' "$LOG_FILE"
