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

if grep -qF 'currentEnvironment' "$SOURCE"; then
    echo 'Current environment title must be removed' >&2
    exit 1
fi

timestamp_geometry=(
    'input:$.NSMakeRect(0, 170, 320, 64), true'
    'unit:$.NSMakeRect(0, 90, 320, 64)'
    'result:$.NSMakeRect(0, 10, 320, 64)'
    'back-local:timestampBackButton.frame = $.NSMakeRect(0, 0, 72, 28)'
    'back-in-bottom:bottomActionView.addSubview(timestampBackButton)'
    'copy-action:runShell('\''printf %s '\'' + shellQuote(timestampResult) + '\'' | /usr/bin/pbcopy'\'')'
    'result-copy:timestampResultField = addTimestampCard(panelText('\''result'\''), timestampResult, timestampCopyButton, $.NSMakeRect(0, 10, 320, 64), false)'
    'copy-button:timestampCopyButton = makePanelButton(panelText('\''copy'\''), '\''copyTimestampResult:'\'', $.NSMakeRect(232, 18, 72, 28))'
    'timestamp-row-title:$.NSMakeRect(16, titleY, 48, 16)'
    'input-row-field:$.NSMakeRect(72, 18, frame.size.width - 88, 28)'
    'result-row-value:$.NSMakeRect(72, valueY, valueWidth, 16)'
    'result-value-width:valueWidth = frame.size.width - control.frame.size.width - 96'
    'editable-title:let titleY = Math.round((frame.size.height - 16) / 2)'
    'editable-field:$.NSMakeRect(72, 18, frame.size.width - 88, 28)'
    'tools-title-center:$.NSMakeRect(16, 24, 184, 16)'
    'timestamp-control-y:controlY = Math.round((frame.size.height - control.frame.size.height) / 2)'
    'timestamp-title-center:titleY = controlY + Math.round((control.frame.size.height - 16) / 2)'
    'timestamp-content-y:const contentY = route === '\''timestamp'\'' ? 64 : 42'
    'timestamp-content-frame:$.NSMakeRect(20, route === '\''timestamp'\'' ? 64 : 42, 320, 234)'
    'timestamp-value-y:valueY = control ? controlY + Math.round((control.frame.size.height - 16) / 2) : titleY'
)

environment_geometry=(
    'global-summary-card:currentGlobalEnvironmentCard = makePanelCard($.NSMakeRect(20, 328, 100, 64))'
    'project-summary-card:currentProjectEnvironmentCard = makePanelCard($.NSMakeRect(130, 328, 100, 64))'
    'maven-summary-card:currentMavenEnvironmentCard = makePanelCard($.NSMakeRect(240, 328, 100, 64))'
    'global-summary-layout:currentGlobalEnvironmentCard.frame = $.NSMakeRect(20, height - 80, 100, 64)'
    'project-summary-layout:currentProjectEnvironmentCard.frame = $.NSMakeRect(130, height - 80, 100, 64)'
    'maven-summary-layout:currentMavenEnvironmentCard.frame = $.NSMakeRect(240, height - 80, 100, 64)'
    'global-card:$.NSMakeRect(0, 178, 320, 56)'
    'project-card:$.NSMakeRect(0, 78, 320, 88)'
    'maven-card:$.NSMakeRect(0, 10, 320, 56)'
    'timestamp-open-card:$.NSMakeRect(0, 170, 320, 64)'
    "project-path-label:makePanelPathLabel(selectedProjectPath || panelText('notSelected'), $.NSMakeRect(16, 46, 168, 12))"
    "project-choose-button:makePanelButton(panelText('chooseProject'), 'chooseProject:', $.NSMakeRect(184, 42, 120, 28))"
)

settings_geometry=(
    'startup-card:$.NSMakeRect(0, 194, 320, 40)'
    'language-card:$.NSMakeRect(0, 146, 320, 40)'
    'appearance-card:$.NSMakeRect(0, 98, 320, 40)'
    'paths-card:$.NSMakeRect(0, 10, 320, 80)'
    'settings-control-center:controlY = Math.round((frame.size.height - control.frame.size.height) / 2)'
    'settings-title-center:titleY = controlY + Math.round((control.frame.size.height - 16) / 2)'
    'jenv-path-label:makePanelPathLabel(jenvPath, $.NSMakeRect(16, 34, 192, 12))'
    'maven-path-label:makePanelPathLabel(mavenGlobalConfPath, $.NSMakeRect(16, 8, 192, 12))'
)

quit_geometry=(
    "button-style:makePanelButton(panelText('quit'), 'quit:', $.NSMakeRect(248, 0, 72, 28), 'quit')"
)

panel_style=(
    'window-material:$.NSVisualEffectMaterialWindowBackground'
    'card-fill:$.NSColor.quaternarySystemFillColor'
    'accent-button:button.contentTintColor = $.NSColor.controlAccentColor'
    'subtle-quit:button.contentTintColor = $.NSColor.secondaryLabelColor'
    'fixed-height:const height = 408'
    'fixed-content:const contentHeight = 234'
    'fixed-content-y:const contentY = route === '\''timestamp'\'' ? 64 : 42'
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
    'route-switch-target-frame:panelContentViews[route].frame = $.NSMakeRect(20, contentY, 320, contentHeight)'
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

if ! awk "/'togglePanel:'/,/panel.showRelativeToRectOfViewPreferredEdge/" "$SOURCE" | grep -qF 'app.activateIgnoringOtherApps(true)'; then
    echo 'Popover must activate the application before showing' >&2
    exit 1
fi

if ! awk "/panel.showRelativeToRectOfViewPreferredEdge/,/^        },/" "$SOURCE" | grep -qF 'panel.contentViewController.view.window.makeKeyAndOrderFront(null)'; then
    echo 'Popover window must become key after showing' >&2
    exit 1
fi

if ! awk "/'togglePanel:'/,/^        },/" "$SOURCE" | grep -qF 'registerPanelEventMonitor'; then
    echo 'Popover must close on outside clicks from other applications and the desktop' >&2
    exit 1
fi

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

if awk '/^function addTimestampCard/,/^}/' "$SOURCE" | grep -qF 'return control'; then
    echo 'Timestamp result field must be the value label, not the copy control' >&2
    exit 1
fi

if awk '/'\''copyTimestampResult:'\''/,/'\''controlTextDidChange:'\''/' "$SOURCE" | grep -qF 'writeObjects'; then
    echo 'Timestamp copy action must use the reliable pbcopy shell bridge' >&2
    exit 1
fi

if awk '/'\''copyTimestampResult:'\''/,/'\''controlTextDidChange:'\''/' "$SOURCE" | grep -qE "runShell\\(shellQuote\\(timestampResult\\) \\+ ' \\| /usr/bin/pbcopy'\\)"; then
    echo 'Timestamp copy payload must be printed before piping to pbcopy' >&2
    exit 1
fi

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
