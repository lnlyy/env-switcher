# EnvSwitcher

[English](README.md)

## 1. 简介

EnvSwitcher 是一个本地 macOS 菜单栏小工具，用来替代日常命令行切换操作。它提供三类切换：

- **全局 JDK**：调用本机 jenv 切换全局 JDK。
- **项目 JDK**：给选中的项目目录写入 `.java-version`。
- **Maven 配置**：切换系统级 `/usr/local/maven/conf/settings.xml` 软链。

它不依赖完整 Xcode。构建只使用 macOS 自带的 `clang`、Cocoa 和 JavaScript for Automation（JXA）。本机当前 `/usr/local/maven/conf` 对当前用户可写，所以切换系统级 Maven 配置不需要 sudo。

<img src="./images/show.png" alt="EnvSwitcher menu" style="zoom: 50%;float:left" />

## 2. 快速开始

文档中的 `<repo-path>`、`<project-path>` 和 `<bundle-id>` 都是占位符，请按本机实际值替换。

### 使用前提

- 运行 App 需要 macOS 图形会话，并已安装可用的 `jenv`；默认路径为 `/opt/homebrew/bin/jenv`。
- 使用 Maven 配置功能前，本机需要已有 Maven 配置目录和 `settings-*.xml` 环境文件；默认目录为 `/usr/local/maven/conf`。
- 使用项目 JDK 功能时，需要先选择一个可写的项目目录，EnvSwitcher 会在其中写入 `.java-version`。
- 构建 App 需要 macOS Command Line Tools 提供 `clang`，以及系统自带的 `osascript`/JXA；不需要完整 Xcode、Node 或 Maven。
- 如果执行 README 中的验证命令，还需要 `node`、`zsh`、`codesign`、`plutil`、`defaults`、`grep`、`mktemp` 和 `ln`；其中 `node` 仅用于语法检查。

### 构建

```zsh
cd <repo-path>
./Scripts/build.sh
```

构建脚本会重新生成：

```text
dist/EnvSwitcher.app
```

### 签名

本地使用采用 ad hoc 签名：

```zsh
codesign --force --sign - dist/EnvSwitcher.app
```

### 启动

```zsh
open dist/EnvSwitcher.app
```

如果之前已经运行旧版本，先在菜单里点 `Quit`，再执行 `open`。如果菜单栏仍有旧进程且无法退出，可先结束脚本进程：

```zsh
pkill -f 'EnvSwitcher.js'
open dist/EnvSwitcher.app
```

## 3. 界面说明

应用启动后不会出现在 Dock，只在屏幕右上角菜单栏显示：

```text
JDK 1.8 / Maven nexus
```

点击菜单栏文字后，菜单顶部会显示当前状态：

```text
Global JDK: 1.8
Project Path: <project-path>
Project JDK: 17
Maven: nexus
```

下面是四个可展开的子菜单：

- `Global JDK`：列出 jenv 中可用的 JDK 版本。当前全局版本前有勾选标记。
- `Project JDK`：先选择一个项目目录，再选择 JDK 版本。当前项目版本前有勾选标记。
- `Maven`：列出可用的 Maven 环境名称。当前环境前有勾选标记。
- `Paths`：设置 jenv 可执行文件路径和 Maven conf 目录路径。

其他菜单项：

- `Refresh`：重新读取 jenv、项目和 Maven 的当前状态。
- `Quit`：退出菜单栏应用。

### 状态与健康检查

菜单每次展开前会自动重新读取当前状态。若 `jenv` 或 Maven 配置目录不可用，对应子菜单会显示 `unavailable`，并禁用版本或环境切换项。切换失败时，菜单栏标题会追加 `!`，菜单内会显示 `Last Switch: failed` 和失败原因，详细内容也会写入 `/tmp/envswitcher.log`。

## 4. 全局 JDK / 项目 JDK / Maven 使用说明

### 全局 JDK

在 `Global JDK` 子菜单中选择版本后，默认路径下 EnvSwitcher 会执行：

```zsh
/opt/homebrew/bin/jenv global <version>
```

jenv 会更新：

```text
~/.jenv/version
```

菜单栏标题里的 `JDK x` 就是读取这个文件得到的当前全局版本。

### 项目 JDK

在 `Project JDK` 子菜单中：

1. 点击 `Choose Project...`。
2. 选择一个项目目录。
3. 选择 JDK 版本。

选择版本后，EnvSwitcher 会写入：

```text
<项目目录>/.java-version
```

例如选择 `17.0.14` 时，会写入字符串 `17.0.14`。

已选择的项目路径会保存在 macOS 的用户偏好里，下次启动应用时仍会记住。如果尚未选择项目，状态行会显示 `Project JDK: not selected`；如果已选择项目但该目录下没有 `.java-version`，状态行会显示 `Project JDK: not set`。

### Maven 配置

EnvSwitcher 使用系统级 Maven 配置，不使用用户级 `~/.m2/settings.xml`。它按以下规则工作：

1. 扫描配置目录中的环境文件：

   ```text
   /usr/local/maven/conf/settings-*.xml
   ```

   例如：

   ```text
   settings-nexus.xml
   settings-aliyun.xml
   ```

2. 读取当前活动配置：

   ```text
   /usr/local/maven/conf/settings.xml
   ```

3. 切换环境时，创建或替换系统级软链：

   ```text
   /usr/local/maven/conf/settings.xml -> /usr/local/maven/conf/settings-<environment>.xml
   ```

例如选择 `aliyun` 后：

```text
/usr/local/maven/conf/settings.xml -> /usr/local/maven/conf/settings-aliyun.xml
```

切换只替换 `settings.xml` 这个活动配置软链，不修改 `settings-nexus.xml`、`settings-aliyun.xml` 等环境文件内容。当前菜单显示的环境就是系统级 `settings.xml` 当前指向的环境。

如果 `/usr/local/maven/conf` 在其他机器上不可写，需要先调整目录权限，或者用管理员身份运行；本实现不会自动请求 sudo。

## 5. 自定义路径

`Paths` 子菜单提供三个操作：

- `Choose jenv Path...`：选择 jenv 可执行文件。
- `Choose Maven conf Path...`：选择 Maven 配置目录。
- `Reset Paths`：恢复两个默认路径。

jenv、Maven 和项目路径保存在当前用户的 macOS 偏好域中：

```text
<bundle-id>
```

使用的键：

| 键 | 含义 | 默认值 |
|---|---|---|
| `jenvPath` | jenv 可执行文件路径 | `/opt/homebrew/bin/jenv` |
| `mavenConfPath` | Maven conf 目录路径 | `/usr/local/maven/conf` |
| `selectedProjectPath` | 项目 JDK 的项目目录 | 未设置 |

选择完成后菜单会立即刷新，不需要修改源码，也不需要重启 App。之后版本列表、全局切换命令、环境文件扫描、当前环境读取和系统级 `settings.xml` 切换都会使用自定义路径。

## 6. 验证方式

语法检查：

```zsh
node --check Resources/EnvSwitcher.js
zsh -n Scripts/build.sh Scripts/menu-runtime-test.sh Scripts/path-settings-test.sh Scripts/status-health-test.sh Scripts/switch-failure-test.sh
plutil -lint Resources/Info.plist
```

签名检查：

```zsh
codesign --verify --deep --strict --verbose=2 dist/EnvSwitcher.app
```

菜单栏运行时检查：

```zsh
./Scripts/menu-runtime-test.sh
```

运行时检查会临时启动菜单栏应用约 3 秒，然后自动退出，并输出菜单数量、菜单标题和当前状态。它需要真实桌面会话，因此不适合在无法访问 macOS UI 的沙盒里运行。

自定义路径检查：

```zsh
./Scripts/path-settings-test.sh
```

路径检查会临时创建带空格的测试目录、伪造 jenv 和 Maven 配置，并临时写入应用偏好域；结束后会恢复原偏好并清理测试目录。

状态健康检查：

```zsh
./Scripts/status-health-test.sh
```

切换失败检查：

```zsh
./Scripts/switch-failure-test.sh
```

### 日志

应用会把启动和菜单状态写到：

```text
/tmp/envswitcher.log
```

典型内容：

```text
MENU_ITEMS=12, STATUS_MENU_SET=yes
MENU_TITLE=JDK 1.8 / Maven nexus
CURRENT_STATE=Global JDK: 1.8, Project Path: <project-path>, Project JDK: 17, Maven: nexus
MAVEN_TARGET=/usr/local/maven/conf/settings.xml
PATH_SETTINGS=jenv=/opt/homebrew/bin/jenv, maven=/usr/local/maven/conf
JENV_VERSIONS=1.8,11,17,21
MAVEN_ENVIRONMENTS=nexus,aliyun
JENV_AVAILABLE=yes
MAVEN_AVAILABLE=yes
LAST_SWITCH=none
LAST_SWITCH_MESSAGE=
```

日志只记录当前状态，不记录 Maven 配置文件内容。`/tmp` 会在系统重启后清理。

## 7. 常见问题

### 打开后菜单栏没有变化

通常是旧进程还在运行。先点击菜单里的 `Quit`，再重新 `open`。如果仍然不行：

```zsh
pkill -f 'EnvSwitcher.js'
open dist/EnvSwitcher.app
```

### 菜单里只剩 Quit

这类问题通常说明 JXA 脚本启动时抛错。查看：

```zsh
tail -n 50 /tmp/envswitcher.log
```

历史上出现过一类典型错误：JXA 调用 Objective-C 无参方法时，应写成属性访问，例如：

```javascript
statusMenu.removeAllItems
app.run
```

而不是：

```javascript
statusMenu.removeAllItems()
app.run()
```

### 菜单栏显示 `[id ...]`

这是 JXA 中 Objective-C 字符串没有正确转换为 JavaScript 字符串导致的。代码中应使用：

```javascript
ObjC.unwrap(value)
```

而不是直接 `String(value)`。

### JDK 列表显示默认值

如果菜单显示 `unavailable`，说明当前配置的 jenv 不可执行或没有可用版本。检查 jenv 是否安装在默认路径：

```text
/opt/homebrew/bin/jenv
```

如果路径不同，通过菜单栏选择实际路径：

```text
Paths -> Choose jenv Path...
```

### Maven 显示 `not set`

如果菜单显示 `unavailable`，说明当前配置的 Maven 目录不可用或没有 `settings-*.xml` 文件；如果显示 `not set`，表示没有识别到有效的系统级 `settings.xml` 链接。先检查默认路径：

```text
/usr/local/maven/conf/settings.xml
```

如果配置目录不同，通过菜单栏选择实际目录：

```text
Paths -> Choose Maven conf Path...
```

## 8. 安全与影响范围

- 不访问网络。
- 不修改 `settings-nexus.xml`、`settings-aliyun.xml` 等 Maven 环境文件内容。
- 不修改 Maven 仓库内容。
- 不提交任何 Maven 配置。
- 只在切换时修改 `~/.jenv/version`、项目 `.java-version`、系统级 `/usr/local/maven/conf/settings.xml` 软链。

Maven 配置文件可能包含私有仓库凭据，因此不要把 `env-switcher` 下的构建产物或本机 Maven 配置提交到 Git。

## 9. 卸载与清理

1. 在菜单栏点击 `Quit`。
2. 删除工具目录：

   ```zsh
   rm -rf <repo-path>
   ```

3. 如果不需要保留应用记住的路径：

   ```zsh
   defaults delete <bundle-id> jenvPath
   defaults delete <bundle-id> mavenConfPath
   defaults delete <bundle-id> selectedProjectPath
   ```

卸载应用不会自动回滚已经发生的 JDK 或 Maven 切换结果。

## 10. 维护者补充

### 技术方案

EnvSwitcher 采用轻量原生方案：

- `clang` 编译 `Launcher.m`。
- `Launcher.m` 启动 `/usr/bin/osascript -l JavaScript`。
- `EnvSwitcher.js` 通过 JXA 调用 AppKit，创建 `NSStatusItem` 和 `NSMenu`。
- `Info.plist` 设置 `LSUIElement=true`，所以只显示菜单栏入口。

这个方案的选择原因是：

- 不需要安装完整 Xcode。
- 不引入 Electron 或其他运行时依赖。
- 保持工具体积小、启动快。
- 只操作本机配置文件和本机 jenv 命令。

### 实现细节

JDK 版本列表来自：

```zsh
jenv versions
```

菜单会过滤 `system` 和 `oracle` 开头的版本，并按主版本号去重。

Maven 环境名来自配置目录下 `settings-*.xml` 的文件名，例如 `settings-nexus.xml` 对应环境名 `nexus`。当前环境通过解析 `settings.xml` 软链指向的文件名得到。

`dist/` 是生成目录，不需要提交。

### 目录结构

| 路径 | 说明 |
|---|---|
| `README.md` | 英文主文档 |
| `README.zh-CN.md` | 中文说明文档 |
| `Sources/Launcher.m` | Cocoa 启动器，负责调用 `osascript -l JavaScript` |
| `Resources/EnvSwitcher.js` | 菜单栏界面和切换逻辑 |
| `Resources/Info.plist` | App 元信息，`LSUIElement=true` 表示不显示 Dock 图标 |
| `Scripts/build.sh` | 构建脚本 |
| `Scripts/menu-runtime-test.sh` | 菜单栏运行时检查脚本 |
| `Scripts/path-settings-test.sh` | 自定义路径设置检查脚本 |
| `Scripts/status-health-test.sh` | 状态与健康检查脚本 |
| `Scripts/switch-failure-test.sh` | 切换失败报告检查脚本 |
| `dist/EnvSwitcher.app` | 构建产物 |
