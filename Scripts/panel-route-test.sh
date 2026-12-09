#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$ROOT/Resources/EnvSwitcher.js"

required_patterns=(
    "panelRoute = 'environment'"
    "panelContentViews[route]"
    "panelContentViews[key].hidden = key !== route"
    "function switchPanelRoute(route)"
    "function buildPanelContent()"
    "function rebuildAllPanelContent()"
    "function addSettingsPathCard()"
    "makePanelPathLabel(selectedProjectPath || panelText('notSelected')"
    "makePanelButton(panelText('quit'), 'quit:', \$.NSMakeRect(248, 0, 72, 28), 'quit')"
)

for pattern in "${required_patterns[@]}"; do
    if ! grep -qF -- "$pattern" "$SOURCE"; then
        echo "Missing panel route pattern: $pattern" >&2
        exit 1
    fi
done

echo 'PANEL_ROUTE=static-layout-ok'
