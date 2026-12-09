#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/dist/EnvSwitcher.app"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
clang -O2 -framework Cocoa -framework ServiceManagement -o "$APP/Contents/MacOS/EnvSwitcher" "$ROOT/Sources/Launcher.m"
cp "$ROOT/Resources/EnvSwitcher.js" "$APP/Contents/Resources/EnvSwitcher.js"
cp "$ROOT/Resources/Info.plist" "$APP/Contents/Info.plist"
cp "$ROOT/Resources/AppIcon.icns" "$APP/Contents/Resources/AppIcon.icns"

printf 'Built %s\n' "$APP"
