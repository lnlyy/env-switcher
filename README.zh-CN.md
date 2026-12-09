# EnvSwitcher

EnvSwitcher 是一个本地 macOS 菜单栏小工具，用于切换全局 JDK、项目 JDK 和 Maven 配置。点击菜单栏图标会打开一个原生面板，包含“环境”“工具”“设置”三个路由。

[English](README.md)

## 功能

- 通过本机 `jenv` 切换全局 JDK。
- 选择项目目录，并向其 `.java-version` 写入指定 JDK 版本。
- 切换系统级 Maven `settings.xml` 软链。
- 环境页顶部显示当前全局 JDK、项目 JDK 和 Maven 环境。
- 在秒和毫秒两种 Unix 时间戳之间与本地日期时间互相转换。
- 支持中英文界面、系统/浅色/深色外观、自定义路径和登录启动项。
- 使用 Cocoa + JXA 的原生实现，不依赖 Electron、Node.js 运行时或完整 Xcode。

## 界面

<img src="images/1.png" alt="环境页面" width="320">

环境页面。

<img src="images/2.png" alt="工具页面" width="320">

工具页面。

<img src="images/3.png" alt="设置页面" width="320">

设置页面。

## 快速开始

### 使用前提

- macOS 13 或更高版本的图形会话。
- `jenv`，默认路径为 `/opt/homebrew/bin/jenv`。
- 包含 `settings-*.xml` 文件的 Maven 配置目录，默认路径为 `/usr/local/maven/conf`。
- 构建需要 macOS Command Line Tools 提供 `clang`。
- 运行验证脚本时可能还需要 `node`、`zsh`、`codesign`、`plutil`、`defaults`、`grep`、`mktemp` 和 `ln`。

Maven 配置目录需要当前用户可写；应用不会自动请求 sudo。

### 构建和启动

```zsh
cd <repo-path>
./Scripts/build.sh
codesign --force --sign - dist/EnvSwitcher.app
open dist/EnvSwitcher.app
```

如果旧版本仍在运行，先在面板右下角点击“退出”，再打开新构建；必要时可以先结束旧进程：

```zsh
pkill -f 'EnvSwitcher.js'
open dist/EnvSwitcher.app
```

## 面板说明

菜单栏标题显示当前 JDK 和 Maven 状态，切换失败时会追加 `!`。点击状态图标打开固定尺寸面板，三个入口分别是：

| 路由 | 用途 |
|---|---|
| `环境` | 查看并切换全局 JDK、项目 JDK 和 Maven 环境。 |
| `工具` | 打开时间戳转换。 |
| `设置` | 配置登录启动、语言、外观和路径。 |

面板打开时会重新读取当前状态；切换 JDK、项目、Maven 或路径后，界面会立即刷新。

### 全局 JDK

在“全局 JDK”卡片中选择版本。EnvSwitcher 执行：

```zsh
jenv global <version>
```

结果写入：

```text
~/.jenv/version
```

### 项目 JDK

“项目 JDK”卡片会显示当前项目路径。点击“选择项目”选择一个可写目录，然后在同一卡片中选择版本。写入位置是：

```text
<项目路径>/.java-version
```

如果尚未选择项目，路径显示为 `未选择`。项目路径会保存在用户偏好中，下次启动仍然可用。

### Maven 配置

Maven 卡片列出配置目录中的 `settings-*.xml` 环境名，例如 `settings-nexus.xml` 对应 `nexus`。选择环境后，应用只更新活动配置软链：

```text
<Maven conf>/settings.xml -> <Maven conf>/settings-<environment>.xml
```

它不会修改 `settings-nexus.xml`、`settings-aliyun.xml` 等环境文件内容，也不会修改 Maven 仓库内容。

## 时间戳转换

“工具”路由包含一个入口卡片；进入“时间戳转换”后有三张卡片：

1. **输入**：填写 Unix 时间戳或本地日期时间。
2. **单位**：选择日期转时间戳时输出秒或毫秒。
3. **结果**：显示转换结果，底部提供“复制”按钮。

纯数字输入会自动识别：10 位按秒处理，13 位按毫秒处理。日期时间支持以下格式：

```text
YYYY-MM-DD
YYYY-MM-DD HH:mm
YYYY-MM-DD HH:mm:ss
```

日期输入按本地时区转换；数字输入输出本地日期时间。结果为空时显示 `—`。面板左上角的“返回”按钮回到“工具”路由。

## 设置

设置路由包含四张卡片：

- **登录时启动**：通过 `SMAppService` 注册或注销当前应用的登录启动项。
- **语言**：在中文和 English 之间切换。
- **外观**：选择跟随系统、浅色或深色。
- **路径**：显示当前 `jenv` 可执行文件和 Maven 配置目录，并提供两个选择按钮。

偏好保存在 `local.envswitcher` 偏好域：

| 键 | 含义 | 默认值 |
|---|---|---|
| `language` | 面板语言，值为 `zh-CN` 或 `en` | `zh-CN` |
| `appearance` | 外观，值为 `system`、`light` 或 `dark` | `system` |
| `jenvPath` | `jenv` 可执行文件路径 | `/opt/homebrew/bin/jenv` |
| `mavenConfPath` | Maven 配置目录 | `/usr/local/maven/conf` |
| `selectedProjectPath` | 项目 JDK 使用的项目目录 | 未设置 |

路径设置后立即生效；后续版本列表、全局 JDK 切换、Maven 扫描和软链切换都会使用新路径。

## 状态和日志

应用会在面板打开或状态变化后刷新当前状态。`jenv` 或 Maven 配置目录不可用时，对应选择控件显示不可用状态。切换失败时，菜单栏标题会追加 `!`，详情写入：

```text
/tmp/envswitcher.log
```

日志记录当前状态和失败原因，不记录 Maven 配置文件内容。

## 验证

静态检查和构建：

```zsh
node --check Resources/EnvSwitcher.js
./Scripts/ui-regression-test.sh
./Scripts/panel-route-test.sh
./Scripts/build.sh
plutil -lint Resources/Info.plist
codesign --verify --deep --strict --verbose=2 dist/EnvSwitcher.app
```

运行时和行为检查：

```zsh
./Scripts/menu-runtime-test.sh
./Scripts/path-settings-test.sh
./Scripts/status-health-test.sh
./Scripts/switch-failure-test.sh
./Scripts/login-item-test.sh
./Scripts/timestamp-conversion-test.sh
./Scripts/quit-button-test.sh
```

菜单运行时检查和登录启动项检查会使用构建后的应用，并依赖真实桌面会话；不适合在无法访问 macOS UI 的沙盒环境中运行。

## 安全与影响范围

- 不访问网络。
- 不修改 Maven 环境文件内容或 Maven 仓库内容。
- 只修改 `~/.jenv/version`、项目 `.java-version`、系统级 Maven 活动配置软链，以及应用自身的偏好和登录启动项状态。
- 不要提交本机 Maven 配置或 `dist/` 构建产物。

## 实现结构

| 路径 | 说明 |
|---|---|
| `README.md` | 英文主文档 |
| `README.zh-CN.md` | 中文说明文档 |
| `Sources/Launcher.m` | Cocoa 启动器，调用 `osascript -l JavaScript` 并提供 `SMAppService` 登录项命令 |
| `Resources/EnvSwitcher.js` | 菜单栏状态项、原生面板和切换逻辑 |
| `Resources/Info.plist` | 应用元信息；`LSUIElement=true` 表示不显示 Dock 图标 |
| `Scripts/build.sh` | 构建脚本 |
| `Scripts/*.sh` | 静态、UI、路径、运行时和回归检查脚本 |

`dist/EnvSwitcher.app` 是生成产物，不需要提交到源码仓库。
