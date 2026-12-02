#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher.log
APP_PID=''
TEST_PROJECT=''
OLD_SELECTED_PROJECT_PATH=$(defaults read com.yangyang.envswitcher selectedProjectPath 2>/dev/null || true)

cleanup() {
    if [[ -n "${APP_PID:-}" ]]; then
        kill "$APP_PID" 2>/dev/null || true
        wait "$APP_PID" 2>/dev/null || true
    fi
    if [[ -n "$OLD_SELECTED_PROJECT_PATH" ]]; then
        defaults write com.yangyang.envswitcher selectedProjectPath "$OLD_SELECTED_PROJECT_PATH"
    else
        defaults delete com.yangyang.envswitcher selectedProjectPath 2>/dev/null || true
    fi
    if [[ -n "${TEST_PROJECT:-}" ]]; then
        rm -rf "$TEST_PROJECT"
    fi
}
trap cleanup EXIT

rm -f "$LOG_FILE"
TEST_PROJECT=$(mktemp -d '/tmp/envswitcher project test.XXXXXX')
printf '17\n' > "$TEST_PROJECT/.java-version"
defaults write com.yangyang.envswitcher selectedProjectPath "$TEST_PROJECT"
osascript -l JavaScript "$ROOT/Resources/EnvSwitcher.js" >/tmp/envswitcher.out 2>&1 &
APP_PID=$!
sleep 3
kill "$APP_PID" 2>/dev/null || true
wait "$APP_PID" 2>/dev/null || true
APP_PID=''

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

if ! grep -F "Project Path: $TEST_PROJECT" "$LOG_FILE"; then
    echo 'Project path is not shown' >&2
    exit 1
fi

if ! grep -F 'Project JDK: 17' "$LOG_FILE"; then
    echo 'Project JDK is not shown' >&2
    exit 1
fi

grep -E 'MENU_(ITEMS|TITLE|CURRENT_STATE)=' "$LOG_FILE"
