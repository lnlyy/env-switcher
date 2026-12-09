#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/dist/EnvSwitcher.app"
LAUNCHER="$APP/Contents/MacOS/EnvSwitcher"
TEST_SCRIPT=/tmp/envswitcher-login-item-test.js
INITIAL_LOGIN_ITEM=''

login_item_state() {
    if "$LAUNCHER" --login-item-status >/dev/null 2>&1; then
        echo enabled
    else
        echo disabled
    fi
}

cleanup() {
    if [[ "$INITIAL_LOGIN_ITEM" == enabled ]]; then
        "$LAUNCHER" --enable-login-item >/dev/null 2>&1 || true
    else
        "$LAUNCHER" --disable-login-item >/dev/null 2>&1 || true
    fi
}

for required in 'SMAppService' 'ENV_SWITCHER_LAUNCHER_PATH' '--login-item-status' '--enable-login-item' '--disable-login-item'; do
    if ! grep -qF -- "$required" "$ROOT/Sources/Launcher.m"; then
        echo "Missing launcher login-item marker: $required" >&2
        exit 1
    fi
done

for required in 'ENV_SWITCHER_LAUNCHER_PATH' '--login-item-status' '--enable-login-item' '--disable-login-item'; do
    if ! grep -qF -- "$required" "$ROOT/Resources/EnvSwitcher.js"; then
        echo "Missing panel login-item marker: $required" >&2
        exit 1
    fi
done

if [[ ! -x "$LAUNCHER" ]]; then
    echo "Launcher is not built: $LAUNCHER" >&2
    exit 1
fi

STATUS=0
"$LAUNCHER" --login-item-status >/tmp/envswitcher-login-item-status.out 2>&1 || STATUS=$?
if [[ "$STATUS" != 0 && "$STATUS" != 1 ]]; then
    echo "Unexpected login-item status exit code: $STATUS" >&2
    cat /tmp/envswitcher-login-item-status.out >&2
    exit 1
fi

INITIAL_LOGIN_ITEM=$(login_item_state)
trap cleanup EXIT

"$LAUNCHER" --enable-login-item >/tmp/envswitcher-login-item-enable.out 2>&1
if [[ "$(login_item_state)" != enabled ]]; then
    echo 'Login item was not enabled' >&2
    cat /tmp/envswitcher-login-item-enable.out >&2
    exit 1
fi

"$LAUNCHER" --disable-login-item >/tmp/envswitcher-login-item-disable.out 2>&1
if [[ "$(login_item_state)" != disabled ]]; then
    echo 'Login item was not disabled' >&2
    cat /tmp/envswitcher-login-item-disable.out >&2
    exit 1
fi

awk '$0 !~ /^app\.run$/ { print }' "$ROOT/Resources/EnvSwitcher.js" > "$TEST_SCRIPT"
cat >> "$TEST_SCRIPT" <<'EOF'
logLine('LOGIN_ITEM_JXA=' + (currentLoginItemEnabled() ? 'enabled' : 'disabled'))
EOF

rm -f /tmp/envswitcher.log

if ! ENV_SWITCHER_LAUNCHER_PATH="$LAUNCHER" osascript -l JavaScript "$TEST_SCRIPT" >/tmp/envswitcher-login-item-test.out 2>&1; then
    cat /tmp/envswitcher-login-item-test.out >&2
    exit 1
fi

EXPECTED_LOGIN_ITEM_JXA=disabled
if ! grep -q "LOGIN_ITEM_JXA=$EXPECTED_LOGIN_ITEM_JXA" /tmp/envswitcher.log; then
    echo "JXA login-item state does not match launcher state" >&2
    exit 1
fi

echo "LOGIN_ITEM_STATUS_PROBE=ok($STATUS)"
echo "LOGIN_ITEM_ROUNDTRIP=ok"
