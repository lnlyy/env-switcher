#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE=/tmp/envswitcher-timestamp-test.log
TEST_SCRIPT=/tmp/envswitcher-timestamp-test.js

rm -f "$LOG_FILE" "$TEST_SCRIPT"
awk '/^function padTimePart/,/^}/ { print } /^function formatLocalDateTime/,/^}/ { print } /^function convertTimestampInput/,/^}/ { print }' "$ROOT/Resources/EnvSwitcher.js" > "$TEST_SCRIPT"
cat >> "$TEST_SCRIPT" <<'EOF'
const cases = [
    { input: '1796709600', unit: 'seconds', expected: '2026-12-08 14:00:00' },
    { input: '1796709600000', unit: 'seconds', expected: '2026-12-08 14:00:00' },
    { input: '2026-12-08 14:00:00', unit: 'seconds', expected: '1796709600' },
    { input: '2026-12-08 14:00:00', unit: 'milliseconds', expected: '1796709600000' },
    { input: '2026-02-30 10:00:00', unit: 'seconds', expected: '' }
]

let exitCode = 0
for (const testCase of cases) {
    const result = convertTimestampInput(testCase.input, testCase.unit)
    if (result !== testCase.expected) {
        console.log('FAIL convertTimestampInput(' + testCase.input + ', ' + testCase.unit + ') = ' + result + ', expected ' + testCase.expected)
        exitCode = 1
    }
}
EOF

if ! osascript -l JavaScript "$TEST_SCRIPT" > "$LOG_FILE" 2>&1; then
    cat "$LOG_FILE" >&2
    exit 1
fi
cat "$LOG_FILE"
if grep -q 'FAIL' "$LOG_FILE"; then
    exit 1
fi
