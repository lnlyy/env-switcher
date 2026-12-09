#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$ROOT/Resources/EnvSwitcher.js"

if grep -qF 'panelView.frame =' "$SOURCE"; then
    echo 'NSPopover content view frame must not be assigned while shown' >&2
    exit 1
fi

if ! grep -qF "'copy:'" "$SOURCE" || ! grep -qF "'paste:'" "$SOURCE"; then
    echo 'Timestamp input requires standard Copy and Paste menu actions' >&2
    exit 1
fi

if ! grep -qF 'app.mainMenu' "$SOURCE"; then
    echo 'Application must install a main menu for keyboard equivalents' >&2
    exit 1
fi

if ! grep -qF 'currentEnvironmentCard = makePanelCard' "$SOURCE"; then
    echo 'Current environment card must be created before styling' >&2
    exit 1
fi

timestamp_geometry=(
    'input:$.NSMakeRect(0, 170, 320, 64), true'
    'unit:$.NSMakeRect(0, 90, 320, 64)'
    'result:$.NSMakeRect(0, 10, 320, 64)'
    'editable-title:frame.size.height - 28'
    'editable-field:$.NSMakeRect(16, 8, frame.size.width - 32, 28)'
)

environment_geometry=(
    'global-card:$.NSMakeRect(0, 178, 320, 56)'
    'project-card:$.NSMakeRect(0, 78, 320, 88)'
    'maven-card:$.NSMakeRect(0, 10, 320, 56)'
    'timestamp-open-card:$.NSMakeRect(0, 170, 320, 64)'
    "project-path-label:makePanelPathLabel(selectedProjectPath || panelText('notSelected'), $.NSMakeRect(16, 46, 168, 12))"
    "project-choose-button:makePanelButton(panelText('chooseProject'), 'chooseProject:', $.NSMakeRect(184, 42, 120, 28))"
)

settings_geometry=(
    'startup-card:$.NSMakeRect(0, 190, 320, 44)'
    'language-card:$.NSMakeRect(0, 142, 320, 44)'
    'appearance-card:$.NSMakeRect(0, 94, 320, 44)'
    'paths-card:$.NSMakeRect(0, 10, 320, 80)'
    'jenv-path-label:makePanelPathLabel(jenvPath, $.NSMakeRect(16, 34, 192, 12))'
    'maven-path-label:makePanelPathLabel(mavenGlobalConfPath, $.NSMakeRect(16, 8, 192, 12))'
)

quit_geometry=(
    "button-style:makePanelButton(panelText('quit'), 'quit:', $.NSMakeRect(248, 0, 72, 28), 'quit')"
)

panel_style=(
    'window-material:$.NSVisualEffectMaterialWindowBackground'
    'card-fill:$.NSColor.quaternarySystemFillColor'
    'header-fill:$.NSColor.secondarySystemFillColor'
    'accent-button:button.contentTintColor = $.NSColor.controlAccentColor'
    'subtle-quit:button.contentTintColor = $.NSColor.secondaryLabelColor'
    'header-frame:$.NSMakeRect(20, height - 80, 320, 64)'
    'fixed-height:const height = 408'
    'fixed-content:const contentHeight = 234'
    'fixed-content-y:const contentY = 42'
    'fixed-popover:panel.contentSize = $.NSMakeSize(360, 408)'
    'route-accent-refresh:routeSegmentedControl.selectedSegmentBezelColor = $.NSColor.controlAccentColor'
)

for style in "${panel_style[@]}"; do
    label="${style%%:*}"
    expected="${style#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Panel $label style is not unified: $expected" >&2
        exit 1
    fi
done

panel_transition=(
    'popover-animation:panel.animates = true'
    'content-builder:function buildPanelContent()'
    'route-cache:panelContentViews[route]'
    'route-switch-cache:panelContentViews[key].hidden = key !== route'
    'replacement-view:function createPanelContentView(route)'
    'replacement-add:panelView.addSubview(replacementView)'
    'replacement-remove:previousContentView.performSelector('\''removeFromSuperview'\'')'
    'language-cache-refresh:function rebuildAllPanelContent()'
)

for transition in "${panel_transition[@]}"; do
    label="${transition%%:*}"
    expected="${transition#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Panel $label transition is missing: $expected" >&2
        exit 1
    fi
done

if awk '/^function rebuildPanelContent/,/^}/' "$SOURCE" | grep -qF 'clearView(panelContentView)'; then
    echo 'Panel content must be replaced atomically, not cleared while visible' >&2
    exit 1
fi

if awk '/^function switchPanelRoute/,/^}/' "$SOURCE" | grep -qF 'rebuildPanelContent()'; then
    echo 'Route switching must toggle cached views, not rebuild controls' >&2
    exit 1
fi

if awk '/^function switchPanelRoute/,/^}/' "$SOURCE" | grep -qE 'panel\.contentSize|preferredContentSize'; then
    echo 'Route switching must not resize the shown popover' >&2
    exit 1
fi

if ! awk '/^function rebuildAllPanelContent/,/^}/' "$SOURCE" | grep -qF 'panelContentViews[route] = replacementView'; then
    echo 'Language changes must refresh every cached route view' >&2
    exit 1
fi

if ! awk '/^function refreshPanelAfterStateChange/,/^}/' "$SOURCE" | grep -qF 'rebuildAllPanelContent()'; then
    echo 'State changes must refresh every cached route view' >&2
    exit 1
fi

if awk "/'setPanelLanguage:'/,/'setPanelAppearance:'/" "$SOURCE" | grep -qF 'rebuildPanelContent()'; then
    echo 'Language changes must refresh all route caches' >&2
    exit 1
fi

for geometry in "${timestamp_geometry[@]}"; do
    label="${geometry%%:*}"
    expected="${geometry#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Timestamp $label geometry is misaligned: $expected" >&2
        exit 1
    fi
done

for geometry in "${environment_geometry[@]}"; do
    label="${geometry%%:*}"
    expected="${geometry#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Environment $label geometry is misaligned: $expected" >&2
        exit 1
    fi
done

for geometry in "${settings_geometry[@]}"; do
    label="${geometry%%:*}"
    expected="${geometry#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Settings $label geometry is misaligned: $expected" >&2
        exit 1
    fi
done

for geometry in "${quit_geometry[@]}"; do
    label="${geometry%%:*}"
    expected="${geometry#*:}"
    if ! grep -qF "$expected" "$SOURCE"; then
        echo "Quit $label geometry is misaligned: $expected" >&2
        exit 1
    fi
done
