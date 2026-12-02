#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher.log
APP_PID=''
TEST_ROOT=''
OLD_JENV_PATH=$(defaults read com.yangyang.envswitcher jenvPath 2>/dev/null || true)
OLD_MAVEN_CONF_PATH=$(defaults read com.yangyang.envswitcher mavenConfPath 2>/dev/null || true)

cleanup() {
    if [[ -n "${APP_PID:-}" ]]; then
        kill "$APP_PID" 2>/dev/null || true
        wait "$APP_PID" 2>/dev/null || true
    fi
    if [[ -n "$OLD_JENV_PATH" ]]; then
        defaults write com.yangyang.envswitcher jenvPath "$OLD_JENV_PATH"
    else
        defaults delete com.yangyang.envswitcher jenvPath 2>/dev/null || true
    fi
    if [[ -n "$OLD_MAVEN_CONF_PATH" ]]; then
        defaults write com.yangyang.envswitcher mavenConfPath "$OLD_MAVEN_CONF_PATH"
    else
        defaults delete com.yangyang.envswitcher mavenConfPath 2>/dev/null || true
    fi
    if [[ -n "${TEST_ROOT:-}" ]]; then
        rm -rf "$TEST_ROOT"
    fi
}
trap cleanup EXIT

TEST_ROOT=$(mktemp -d '/tmp/envswitcher path test.XXXXXX')
JENV_PATH="$TEST_ROOT/jenv"
MAVEN_CONF_PATH="$TEST_ROOT/maven conf"
MAVEN_SETTINGS_PATH="$MAVEN_CONF_PATH/settings.xml"

printf '#!/bin/zsh\nprintf "system\\n* 21 (set by test)\\n21\\n17\\n"\n' > "$JENV_PATH"
chmod +x "$JENV_PATH"
mkdir -p "$MAVEN_CONF_PATH"
printf '<settings></settings>\n' > "$MAVEN_CONF_PATH/settings-test.xml"
ln -s settings-test.xml "$MAVEN_SETTINGS_PATH"

defaults write com.yangyang.envswitcher jenvPath "$JENV_PATH"
defaults write com.yangyang.envswitcher mavenConfPath "$MAVEN_CONF_PATH"

rm -f "$LOG_FILE"
osascript -l JavaScript "$ROOT/Resources/EnvSwitcher.js" >/tmp/envswitcher-path-test.out 2>&1 &
APP_PID=$!
sleep 3
kill "$APP_PID" 2>/dev/null || true
wait "$APP_PID" 2>/dev/null || true
APP_PID=''

if ! grep -q 'SETTINGS_MENU=yes' "$LOG_FILE"; then
    echo 'Missing path settings menu' >&2
    exit 1
fi

EXPECTED_PATHS="PATH_SETTINGS=jenv=$JENV_PATH, maven=$MAVEN_CONF_PATH"
if ! grep -F "$EXPECTED_PATHS" "$LOG_FILE"; then
    echo 'Configured paths are not used' >&2
    exit 1
fi

if ! grep -F 'MENU_TITLE=JDK 1.8 / Maven test' "$LOG_FILE"; then
    echo 'Configured Maven path does not affect current environment' >&2
    exit 1
fi

if ! grep -F 'JENV_VERSIONS=21,17' "$LOG_FILE"; then
    echo 'Configured jenv path does not affect version list' >&2
    exit 1
fi

if ! grep -F "MAVEN_TARGET=$MAVEN_SETTINGS_PATH" "$LOG_FILE"; then
    echo 'Configured Maven path does not affect settings.xml' >&2
    exit 1
fi

grep -E 'MENU_(ITEMS|TITLE|CURRENT_STATE|PATH_SETTINGS)|SETTINGS_MENU|MAVEN_TARGET|JENV_VERSIONS' "$LOG_FILE"
