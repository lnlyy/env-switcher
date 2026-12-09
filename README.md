# EnvSwitcher

A lightweight macOS menu bar app for switching jenv JDK versions and Maven settings profiles. The status item opens a native panel with Environment, Tools, and Settings routes.

[中文文档](README.zh-CN.md)

## Features

- Switch the global JDK with the local `jenv` command.
- Select a project directory and write its `.java-version` file.
- Switch the active system-level Maven `settings.xml` symlink.
- Show the current global JDK, project JDK, and Maven profile at the top of the Environment route.
- Convert Unix timestamps in either seconds or milliseconds to and from local date and time.
- Keep Chinese/English, system/light/dark appearance, custom paths, and launch-at-login preferences.
- Run as a native menu bar app without Electron, Node.js, or a full Xcode installation.

## Interface

<img src="images/1.png" alt="Environment route" width="320">

Environment route.

<img src="images/2.png" alt="Tools route" width="320">

Tools route.

<img src="images/3.png" alt="Settings route" width="320">

Settings route.

## Requirements

- macOS with a graphical session.
- `jenv`, installed at `/opt/homebrew/bin/jenv` by default.
- A Maven configuration directory containing `settings-*.xml` files, at `/usr/local/maven/conf` by default.
- macOS Command Line Tools with `clang` for building.
- Optional verification tools: `node`, `zsh`, `codesign`, `plutil`, `defaults`, `grep`, `mktemp`, and `ln`.

The Maven configuration directory must be writable by the current user. EnvSwitcher does not request sudo automatically.

## Build and run

```zsh
cd <repo-path>
./Scripts/build.sh
codesign --force --sign - dist/EnvSwitcher.app
open dist/EnvSwitcher.app
```

If an older version is running, choose `Quit` at the bottom-right of the panel before opening the new build. If the old process cannot be stopped:

```zsh
pkill -f 'EnvSwitcher.js'
open dist/EnvSwitcher.app
```

Clicking the status item toggles the panel. Its fixed routes are:

| Route | Purpose |
|---|---|
| `Environment` | Show and switch the global JDK, project JDK, and Maven profile. |
| `Tools` | Open the timestamp converter. |
| `Settings` | Configure startup, language, appearance, and paths. |

The panel displays current values when opened. Switching a value refreshes the visible panel immediately.

### Global JDK

Choose a version in the `Global JDK` row. EnvSwitcher runs `jenv global <version>`, which updates `~/.jenv/version`.

### Project JDK

In the `Project JDK` row, choose the visible project directory with `Choose Project...`, then select a JDK version. EnvSwitcher writes the selected version to `<project-path>/.java-version` and remembers the project path. If no project has been selected, the row shows `not selected`.

### Maven profile

The `Maven` row lists environment names from `settings-*.xml` files in the configured Maven directory. Selecting an environment updates:

```text
/usr/local/maven/conf/settings.xml -> /usr/local/maven/conf/settings-<environment>.xml
```

EnvSwitcher only replaces the active `settings.xml` symlink. It does not modify the contents of `settings-nexus.xml`, `settings-aliyun.xml`, or other profile files.

### Tools and timestamp

The `Tools` route has one card that opens `Timestamp`. The timestamp route has three cards:

1. **Input** — enter a Unix timestamp or local date.
2. **Unit** — choose `seconds` or `milliseconds` for date-to-timestamp output.
3. **Result** — show the converted value, with `Copy` in the bottom action bar.

Numeric input is detected automatically: 10 digits are treated as seconds and 13 digits as milliseconds. Date input accepts `YYYY-MM-DD`, `YYYY-MM-DD HH:mm`, or `YYYY-MM-DD HH:mm:ss`. When the input is a date, the result is a Unix timestamp in the selected unit. When the input is numeric, the result is local date and time.

### Settings

The `Settings` route contains cards for:

- **Launch at Login** — enable or disable the macOS login item through `SMAppService`.
- **Language** — switch the panel between Chinese and English.
- **Appearance** — follow the system appearance or force light or dark mode.
- **Paths** — show the current `jenv` executable and Maven configuration directory, with buttons to choose replacements.

Preferences are stored in the `local.envswitcher` macOS defaults domain:

| Key | Meaning | Default |
|---|---|---|
| `language` | Panel language, `zh-CN` or `en` | `zh-CN` |
| `appearance` | Panel appearance, `system`, `light`, or `dark` | `system` |
| `jenvPath` | `jenv` executable path | `/opt/homebrew/bin/jenv` |
| `mavenConfPath` | Maven configuration directory | `/usr/local/maven/conf` |
| `selectedProjectPath` | Project directory used by `.java-version` | Not set |

Path changes take effect immediately. Subsequent JDK and Maven reads and switches use the selected paths.

## Status and logging

The panel refreshes its state when it opens. If `jenv` or the Maven configuration directory is unavailable, the related environment row shows `unavailable`. If a switch fails, the menu bar title gains `!` and details are written to:

```text
/tmp/envswitcher.log
```

The log records current state only; it does not record Maven configuration file contents.

## Verification

```zsh
node --check Resources/EnvSwitcher.js
./Scripts/ui-regression-test.sh
./Scripts/panel-route-test.sh
./Scripts/build.sh
plutil -lint Resources/Info.plist
codesign --verify --deep --strict --verbose=2 dist/EnvSwitcher.app
```

Runtime and behavior checks:

```zsh
./Scripts/menu-runtime-test.sh
./Scripts/path-settings-test.sh
./Scripts/status-health-test.sh
./Scripts/switch-failure-test.sh
./Scripts/login-item-test.sh
./Scripts/timestamp-conversion-test.sh
./Scripts/quit-button-test.sh
```

The menu runtime and login item tests use the built app and a real desktop session. They are not suitable for sandboxed environments without macOS UI access.

## Safety and impact

- EnvSwitcher does not access the network.
- It does not modify Maven profile file contents or Maven repository contents.
- It changes `~/.jenv/version`, the selected project's `.java-version`, the active system-level `settings.xml` symlink, and the app's own preference/login-item state.
- Do not commit local Maven configuration files or generated `dist/` output.

## Implementation

- `Sources/Launcher.m` is compiled with `clang` and launches `osascript -l JavaScript`.
- `Resources/EnvSwitcher.js` uses JXA and AppKit to create the `NSStatusItem` and `NSPopover`.
- The launcher exposes `SMAppService` commands used by the panel's launch-at-login switch.
- `Resources/Info.plist` sets `LSUIElement=true`, so the app appears only in the menu bar.
- The app targets macOS 13 or later.

`dist/EnvSwitcher.app` is generated by `Scripts/build.sh` and is not intended for source control.
