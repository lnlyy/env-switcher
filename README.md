# EnvSwitcher

![image-20261202090129373](/Users/yangyang/Library/Application Support/typora-user-images/image-20261202090129373.png)

EnvSwitcher 是一个本地 macOS 菜单栏小工具，用来替代日常命令行切换操作。它提供三类切换：

- **全局 JDK**：调用本机 jenv 切换全局 JDK。
- **项目 JDK**：给选中的项目目录写入 `.java-version`。
- **Maven 配置**：切换系统级 `/usr/local/maven/conf/settings.xml` 软链。

它不依赖完整 Xcode。构建只使用 macOS 自带的 `clang`、Cocoa 和 JavaScript for Automation（JXA）。本机当前 `/usr/local/maven/conf` 对当前用户可写，所以切换系统级 Maven 配置不需要 sudo。

## 界面说明

应用启动后不会出现在 Dock，只在屏幕右上角菜单栏显示：

```text
JDK 1.8 / Maven nexus
```

点击菜单栏文字后，菜单顶部会显示当前状态：

```text
Global JDK: 1.8
Project JDK: not selected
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

## 快速开始

### 1. 构建

```zsh
cd /env-switcher
./Scripts/build.sh
```

构建脚本会重新生成：

```text
dist/EnvSwitcher.app
```

### 2. 签名

本地使用采用 ad hoc 签名：

```zsh
codesign --force --sign - dist/EnvSwitcher.app
```

### 3. 启动

```zsh
open dist/EnvSwitcher.app
```

如果之前已经运行旧版本，先在菜单里点 `Quit`，再执行 `open`。如果菜单栏仍有旧进程且无法退出，可先结束脚本进程：

```zsh
pkill -f 'EnvSwitcher.js'
open dist/EnvSwitcher.app
```

## JDK 切换逻辑

`Paths` 子菜单中的 `Choose jenv Path...` 选择 jenv 可执行文件。默认路径是：

```text
/opt/homebrew/bin/jenv
```

选择后会保存到用户偏好，之后版本列表和全局切换命令都会使用这个路径。`Reset Paths` 会恢复默认路径。

### 全局 JDK

EnvSwitcher 通过以下命令读取版本列表：

```zsh
/opt/homebrew/bin/jenv versions
```

菜单会过滤 `system` 和 `oracle64-*`，并按主版本号去重。选择某个版本后，实际执行：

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

已选择的项目路径会保存在 macOS 的用户偏好里，下次启动应用时仍会记住。应用标识是：

```text
com.xxxx.envswitcher
```

如果尚未选择项目，菜单会显示：

```text
Project JDK: not selected
```

## Maven 切换逻辑

`Paths` 子菜单中的 `Choose Maven conf Path...` 选择 Maven 配置目录。默认目录是：

```text
/usr/local/maven/conf
```

选择后会保存到用户偏好，之后环境文件扫描、当前环境读取和系统级 `settings.xml` 切换都会使用这个目录。`Reset Paths` 会恢复默认目录。

EnvSwitcher 使用系统级 Maven 配置，不使用用户级 `~/.m2/settings.xml`。

它按以下规则工作：

1. 扫描系统级目录中的环境文件：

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

## 目录结构

| 路径 | 说明 |
|---|---|
| `README.md` | 本说明文档 |
| `Sources/Launcher.m` | Cocoa 启动器，负责调用 `osascript -l JavaScript` |
| `Resources/EnvSwitcher.js` | 菜单栏界面和切换逻辑 |
| `Resources/Info.plist` | App 元信息，`LSUIElement=true` 表示不显示 Dock 图标 |
| `Scripts/build.sh` | 构建脚本 |
| `Scripts/menu-runtime-test.sh` | 菜单栏运行时检查脚本 |
| `Scripts/path-settings-test.sh` | 自定义路径设置检查脚本 |
| `dist/EnvSwitcher.app` | 构建产物 |

## 路径设置存储

jenv 和 Maven 路径保存在当前用户的 macOS 偏好域中：

```text
com.xxxx.envswitcher
```

使用的键：

| 键 | 含义 | 默认值 |
|---|---|---|
| `jenvPath` | jenv 可执行文件路径 | `/opt/homebrew/bin/jenv` |
| `mavenConfPath` | Maven conf 目录路径 | `/usr/local/maven/conf` |
| `selectedProjectPath` | 项目 JDK 的项目目录 | 未设置 |

这些设置不需要修改源码，也不需要重启 App；选择完成后菜单会立即刷新。

`dist/` 是生成目录，不需要提交。整个 `.local-tools/` 已被工作区根目录的 `.gitignore` 忽略。

## 技术方案

EnvSwitcher 采用的是轻量原生方案：

- `clang` 编译 `Launcher.m`。
- `Launcher.m` 启动 `/usr/bin/osascript -l JavaScript`。
- `EnvSwitcher.js` 通过 JXA 调用 AppKit，创建 `NSStatusItem` 和 `NSMenu`。
- `Info.plist` 设置 `LSUIElement=true`，所以只显示菜单栏入口。

这个方案的选择原因是：

- 不需要安装完整 Xcode。
- 不引入 Electron 或其他运行时依赖。
- 保持工具体积小、启动快。
- 只操作本机配置文件和本机 jenv 命令。

## 验证方式

语法检查：

```zsh
node --check Resources/EnvSwitcher.js
zsh -n Scripts/build.sh Scripts/menu-runtime-test.sh Scripts/path-settings-test.sh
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

## 日志

应用会把启动和菜单状态写到：

```text
/tmp/envswitcher.log
```

典型内容：

```text
MENU_ITEMS=11, STATUS_MENU_SET=yes
MENU_TITLE=JDK 1.8 / Maven nexus
CURRENT_STATE=Global JDK: 1.8, Project JDK: not selected, Maven: nexus
MAVEN_TARGET=/usr/local/maven/conf/settings.xml
PATH_SETTINGS=jenv=/opt/homebrew/bin/jenv, maven=/usr/local/maven/conf
JENV_VERSIONS=1.8,11,17,21
```

日志只记录当前状态，不记录 Maven 配置文件内容。`/tmp` 会在系统重启后清理。

## 常见问题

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

检查 jenv 是否安装在：

```text
/opt/homebrew/bin/jenv
```

如果路径不同，需要修改 `Resources/EnvSwitcher.js` 顶部的 `jenvPath`。
```

应改为通过菜单栏的 `Paths -> Choose jenv Path...` 选择实际路径：

```text
Paths -> Choose jenv Path...

### Maven 显示 `not set`

表示没有识别到有效的系统级 `settings.xml` 链接。检查：

```text
/usr/local/maven/conf/settings.xml
```

```

应改为通过菜单栏的 `Paths -> Choose Maven conf Path...` 选择实际目录：

```text
Paths -> Choose Maven conf Path...

## 安全与影响范围

- 不访问网络。
- 不修改 `settings-nexus.xml`、`settings-aliyun.xml` 等 Maven 环境文件内容。
- 不修改 Maven 仓库内容。
- 不提交任何 Maven 配置。
- 只在切换时修改 `~/.jenv/version`、项目 `.java-version`、系统级 `/usr/local/maven/conf/settings.xml` 软链。

Maven 配置文件可能包含私有仓库凭据，因此不要把 `env-switcher` 下的构建产物或本机 Maven 配置提交到 Git。

## 卸载与清理

1. 在菜单栏点击 `Quit`。
2. 删除工具目录：

   ```zsh
   rm -rf /env-switcher
```

3. 如果不需要保留应用记住的路径：

   ```zsh
   defaults delete com.xxx.envswitcher jenvPath
   defaults delete com.xxx.envswitcher mavenConfPath
   defaults delete com.xxx.envswitcher selectedProjectPath
   ```

卸载应用不会自动回滚已经发生的 JDK 或 Maven 切换结果。
