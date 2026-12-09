#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$ROOT/Resources/EnvSwitcher.js"

required_patterns=(
    "makePanelButton(panelText('quit'), 'quit:', \$.NSMakeRect(248, 0, 72, 28), 'quit')"
    "'quit:'"
    "app.terminate(null)"
)

for pattern in "${required_patterns[@]}"; do
    if ! grep -qF -- "$pattern" "$SOURCE"; then
        echo "Missing quit button pattern: $pattern" >&2
        exit 1
    fi
done

echo 'QUIT_BUTTON=standard-72x28'
