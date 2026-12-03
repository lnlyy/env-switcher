#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher.log
APP_PID=''
OLD_JENV_PATH=$(defaults read local.envswitcher jenvPath 2>/dev/null || true)
OLD_MAVEN_CONF_PATH=$(defaults read local.envswitcher mavenConfPath 2>/dev/null || true)

cleanup() {
    if [[ -n "${APP_PID:-}" ]]; then
        kill "$APP_PID" 2>/dev/null || true
        wait "$APP_PID" 2>/dev/null || true
    fi
    if [[ -n "$OLD_JENV_PATH" ]]; then
        defaults write local.envswitcher jenvPath "$OLD_JENV_PATH"
    else
        defaults delete local.envswitcher jenvPath 2>/dev/null || true
    fi
    if [[ -n "$OLD_MAVEN_CONF_PATH" ]]; then
        defaults write local.envswitcher mavenConfPath "$OLD_MAVEN_CONF_PATH"
    else
        defaults delete local.envswitcher mavenConfPath 2>/dev/null || true
    fi
}
trap cleanup EXIT

rm -f "$LOG_FILE"
defaults write local.envswitcher jenvPath '/tmp/envswitcher-invalid-jenv'
defaults write local.envswitcher mavenConfPath '/tmp/envswitcher-invalid-maven-conf'

osascript -l JavaScript "$ROOT/Resources/EnvSwitcher.js" >/tmp/envswitcher-status-health.out 2>&1 &
APP_PID=$!
sleep 3
kill "$APP_PID" 2>/dev/null || true
wait "$APP_PID" 2>/dev/null || true
APP_PID=''

if ! grep -q 'JENV_AVAILABLE=no' "$LOG_FILE"; then
    echo 'jenv availability is not reported' >&2
    exit 1
fi

if ! grep -q 'MAVEN_AVAILABLE=no' "$LOG_FILE"; then
    echo 'Maven availability is not reported' >&2
    exit 1
fi

if grep -q 'JENV_VERSIONS=1.8,11,17,21' "$LOG_FILE"; then
    echo 'Invalid jenv path still shows fallback versions' >&2
    exit 1
fi

if grep -q 'MAVEN_ENVIRONMENTS=nexus,aliyun' "$LOG_FILE"; then
    echo 'Invalid Maven path still shows fallback environments' >&2
    exit 1
fi

grep -E 'JENV_AVAILABLE|MAVEN_AVAILABLE|MENU_TITLE' "$LOG_FILE"
