#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher.log
TEST_ROOT=''
TEST_SCRIPT=''
OLD_JENV_PATH=$(defaults read local.envswitcher jenvPath 2>/dev/null || true)

cleanup() {
    if [[ -n "$OLD_JENV_PATH" ]]; then
        defaults write local.envswitcher jenvPath "$OLD_JENV_PATH"
    else
        defaults delete local.envswitcher jenvPath 2>/dev/null || true
    fi
    if [[ -n "${TEST_ROOT:-}" ]]; then
        rm -rf "$TEST_ROOT"
    fi
    if [[ -n "${TEST_SCRIPT:-}" ]]; then
        rm -f "$TEST_SCRIPT"
    fi
}
trap cleanup EXIT

TEST_ROOT=$(mktemp -d '/tmp/envswitcher switch test.XXXXXX')
TEST_SCRIPT="$TEST_ROOT/EnvSwitcherSwitchTest.js"
JENV_PATH="$TEST_ROOT/jenv"

printf '#!/bin/zsh\nexit 1\n' > "$JENV_PATH"
chmod +x "$JENV_PATH"
defaults write local.envswitcher jenvPath "$JENV_PATH"

rm -f "$LOG_FILE"
awk '$0 !~ /^app\.run$/ { print }' "$ROOT/Resources/EnvSwitcher.js" > "$TEST_SCRIPT"
printf '\nsetGlobalJDK("17")\nrebuildMenu()\n' >> "$TEST_SCRIPT"
osascript -l JavaScript "$TEST_SCRIPT" >/tmp/envswitcher-switch-failure.out 2>&1

if ! grep -q 'LAST_SWITCH=failed' "$LOG_FILE"; then
    echo 'Failed jenv switch is not reported' >&2
    exit 1
fi

if ! grep -q 'Global JDK switch failed' "$LOG_FILE"; then
    echo 'Switch failure detail is not reported' >&2
    exit 1
fi

grep -E 'MENU_TITLE|LAST_SWITCH' "$LOG_FILE"
