ObjC.import('Cocoa')

const app = $.NSApplication.sharedApplication
const statusItem = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength)
const statusMenu = $.NSMenu.alloc.initWithTitle('EnvSwitcher')
statusMenu.autoenablesItems = false
const homePath = ObjC.unwrap($.NSHomeDirectory())
const userDefaults = $.NSUserDefaults.alloc.initWithSuiteName('local.envswitcher')
const defaultJenvPath = '/opt/homebrew/bin/jenv'
const defaultMavenConfPath = '/usr/local/maven/conf'

let panelRoute = 'environment'
let panelLanguage = storedString('language', 'zh-CN')
let panelAppearance = storedString('appearance', 'system')
let loginItemEnabled = currentLoginItemEnabled()
let timestampUnit = 'seconds'

const panelStrings = {
    'zh-CN': {
        environment: '环境',
        tools: '工具',
        settings: '设置',
        globalJDK: '全局 JDK',
        projectJDK: '项目 JDK',
        maven: 'Maven',
        chooseProject: '选择项目',
        projectPath: '项目路径',
        jenvPath: 'jenv 路径',
        mavenConfPath: 'Maven conf 路径',
        choose: '选择',
        notSelected: '未选择',
        timestamp: '时间戳转换',
        open: '打开',
        startup: '开机自启',
        language: '语言',
        appearance: '外观',
        system: '跟随系统',
        light: '亮色',
        dark: '暗色',
        paths: '路径设置',
        chooseJenvPath: 'jenv 路径',
        chooseMavenPath: 'Maven conf',
        input: '输入',
        inputPlaceholder: '时间戳或日期',
        unit: '单位',
        seconds: '秒',
        milliseconds: '毫秒',
        result: '结果',
        back: '返回',
        copy: '复制',
        quit: '退出'
    },
    en: {
        environment: 'Environment',
        tools: 'Tools',
        settings: 'Settings',
        globalJDK: 'Global JDK',
        projectJDK: 'Project JDK',
        maven: 'Maven',
        chooseProject: 'Choose Project',
        projectPath: 'Project Path',
        jenvPath: 'jenv Path',
        mavenConfPath: 'Maven conf Path',
        choose: 'Choose',
        notSelected: 'Not selected',
        timestamp: 'Timestamp',
        open: 'Open',
        startup: 'Launch at Login',
        language: 'Language',
        appearance: 'Appearance',
        system: 'System',
        light: 'Light',
        dark: 'Dark',
        paths: 'Paths',
        chooseJenvPath: 'jenv Path',
        chooseMavenPath: 'Maven conf',
        input: 'Input',
        inputPlaceholder: 'Timestamp or date',
        unit: 'Unit',
        seconds: 'Seconds',
        milliseconds: 'Milliseconds',
        result: 'Result',
        back: 'Back',
        copy: 'Copy',
        quit: 'Quit'
    }
}

function panelText(key) {
    const language = panelStrings[panelLanguage] ? panelLanguage : 'zh-CN'
    return panelStrings[language][key] || panelStrings['zh-CN'][key]
}

const panel = $.NSPopover.alloc.init
const panelViewController = $.NSViewController.alloc.init
const panelView = $.NSVisualEffectView.alloc.initWithFrame($.NSMakeRect(0, 0, 360, 408))
let currentGlobalEnvironmentCard = null
let currentProjectEnvironmentCard = null
let currentMavenEnvironmentCard = null
let currentGlobalKeyLabel = null
let currentGlobalValueLabel = null
let currentProjectKeyLabel = null
let currentProjectValueLabel = null
let currentMavenKeyLabel = null
let currentMavenValueLabel = null
let routeSegmentedControl = null
let timestampBackButton = null
let panelContentView = null
const panelContentViews = {}
let bottomActionView = null
let quitButton = null
let timestampCopyButton = null
let timestampInputField = null
let timestampResultField = null
let timestampInput = ''
let timestampResult = '—'
let panelEventMonitor = null

function storedString(key, fallback) {
    const value = ObjC.unwrap(userDefaults.stringForKey(key))
    return value ? String(value) : fallback
}

let jenvPath = storedString('jenvPath', defaultJenvPath)
let mavenGlobalConfPath = storedString('mavenConfPath', defaultMavenConfPath)
let mavenActivePath = mavenGlobalConfPath + '/settings.xml'

let selectedProjectPath = userDefaults.stringForKey('selectedProjectPath')
if (selectedProjectPath) {
    selectedProjectPath = ObjC.unwrap(selectedProjectPath)
}

let lastSwitchResult = 'none'
let lastSwitchMessage = ''

function runShell(command) {
    const task = $.NSTask.alloc.init
    task.launchPath = '/bin/zsh'
    task.arguments = ['-c', command]
    const pipe = $.NSPipe.pipe
    task.standardOutput = pipe
    task.standardError = pipe
    task.launch
    task.waitUntilExit

    const data = pipe.fileHandleForReading.readDataToEndOfFile
    const output = $.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding)
    return {
        status: task.terminationStatus,
        output: output ? ObjC.unwrap(output) : ''
    }
}

function shellQuote(value) {
    return "'" + String(value).replace(/'/g, "'\\''") + "'"
}

function padTimePart(value) {
    return String(value).padStart(2, '0')
}

function formatLocalDateTime(date) {
    return date.getFullYear() + '-' +
        padTimePart(date.getMonth() + 1) + '-' +
        padTimePart(date.getDate()) + ' ' +
        padTimePart(date.getHours()) + ':' +
        padTimePart(date.getMinutes()) + ':' +
        padTimePart(date.getSeconds())
}

function convertTimestampInput(value, unit) {
    const input = String(value).trim()
    if (!input) {
        return ''
    }

    if (/^\d+$/.test(input)) {
        let seconds = Number(input)
        if (input.length === 13) {
            seconds = Math.floor(seconds / 1000)
        } else if (input.length !== 10) {
            return ''
        }
        return formatLocalDateTime(new Date(seconds * 1000))
    }

    const normalized = input.replace(/\//g, '-').replace('T', ' ').replace(/\s+/g, ' ').trim()
    const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/)
    if (!match) {
        return ''
    }

    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const hour = match[4] ? Number(match[4]) : 0
    const minute = match[5] ? Number(match[5]) : 0
    const second = match[6] ? Number(match[6]) : 0
    const date = new Date(year, month - 1, day, hour, minute, second)
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
        return ''
    }

    const seconds = Math.floor(date.getTime() / 1000)
    return unit === 'milliseconds' ? String(seconds * 1000) : String(seconds)
}

function updateTimestampResult() {
    if (!timestampInputField || !timestampResultField) {
        return
    }

    timestampInput = ObjC.unwrap(timestampInputField.stringValue) || ''
    timestampResult = convertTimestampInput(timestampInput, timestampUnit) || '—'
    timestampResultField.stringValue = timestampResult
}

function launcherExecutablePath() {
    const environment = $.NSProcessInfo.processInfo.environment
    const path = ObjC.unwrap(environment.objectForKey('ENV_SWITCHER_LAUNCHER_PATH'))
    return path ? String(path) : ''
}

function setLoginItemEnabled(enabled) {
    const launcherPath = launcherExecutablePath()
    if (!launcherPath) {
        loginItemEnabled = false
        return false
    }

    const command = shellQuote(launcherPath) + (enabled ? ' --enable-login-item' : ' --disable-login-item')
    runShell(command)
    loginItemEnabled = currentLoginItemEnabled()
    return loginItemEnabled === enabled
}

function currentLoginItemEnabled() {
    const launcherPath = launcherExecutablePath()
    if (!launcherPath) {
        return false
    }

    const result = runShell(shellQuote(launcherPath) + ' --login-item-status')
    return Number(result.status) === 0
}

function logLine(line) {
    const logPath = '/tmp/envswitcher.log'
    const fileManager = $.NSFileManager.defaultManager
    if (!fileManager.fileExistsAtPath(logPath)) {
        $.NSString.stringWithString('').writeToFileAtomicallyEncodingError(logPath, true, $.NSUTF8StringEncoding, null)
    }

    const handle = $.NSFileHandle.fileHandleForWritingAtPath(logPath)
    if (handle) {
        const data = $.NSString.stringWithString(new Date().toISOString() + ' ' + line + '\n').dataUsingEncoding($.NSUTF8StringEncoding)
        handle.seekToEndOfFile
        handle.writeData(data)
        handle.closeFile
    }
}

function parseJenvVersions(output) {
    const versions = []
    for (const line of String(output).split('\n')) {
        let value = line.trim()
        if (value.startsWith('* ')) {
            value = value.substring(2)
        }
        const parenIndex = value.indexOf(' (')
        if (parenIndex !== -1) {
            value = value.substring(0, parenIndex)
        }
        value = value.trim()
        if (!value || value === 'system' || value.startsWith('oracle')) {
            continue
        }
        const major = value.split('.')[0]
        if (!versions.some(existing => existing.split('.')[0] === major) || versions.some(existing => existing.split('.')[0] === major && existing.length > value.length)) {
            const index = versions.findIndex(existing => existing.split('.')[0] === major)
            if (index === -1) {
                versions.push(value)
            } else {
                versions[index] = value
            }
        }
    }
    return versions
}

function listJenvVersions() {
    const fileManager = $.NSFileManager.defaultManager
    if (!fileManager.isExecutableFileAtPath(jenvPath)) {
        return []
    }
    const result = runShell(shellQuote(jenvPath) + ' versions')
    if (result.status !== 0) {
        return []
    }
    const versions = parseJenvVersions(result.output)
    return versions
}

function listMavenEnvironments() {
    const fileManager = $.NSFileManager.defaultManager
    if (!fileManager.fileExistsAtPath(mavenGlobalConfPath)) {
        return []
    }
    const files = fileManager.contentsOfDirectoryAtPathError(mavenGlobalConfPath, null)
    const environments = []
    for (let index = 0; index < files.count; index++) {
        const name = ObjC.unwrap(files.objectAtIndex(index))
        if (name.startsWith('settings-') && name.endsWith('.xml')) {
            environments.push(name.substring(9, name.length - 4))
        }
    }
    return environments
}

function currentMavenEnvironment() {
    const fileManager = $.NSFileManager.defaultManager
    if (!fileManager.fileExistsAtPath(mavenActivePath)) {
        return 'not set'
    }

    const destination = fileManager.destinationOfSymbolicLinkAtPathError(mavenActivePath, null)
    if (!destination) {
        return 'not set'
    }

    const fileName = ObjC.unwrap(destination.lastPathComponent)
    if (!fileName.startsWith('settings-') || !fileName.endsWith('.xml')) {
        return 'not set'
    }
    return fileName.substring(9, fileName.length - 4)
}

function setMavenEnvironment(environment) {
    const source = mavenGlobalConfPath + '/settings-' + environment + '.xml'
    const target = mavenActivePath
    const fileManager = $.NSFileManager.defaultManager

    if (!fileManager.fileExistsAtPath(source)) {
        lastSwitchResult = 'failed'
        lastSwitchMessage = 'Maven source not found: ' + source
        return false
    }

    const result = runShell('/bin/ln -sfn ' + shellQuote(source) + ' ' + shellQuote(target))
    if (result.status !== 0 || currentMavenEnvironment() !== environment) {
        lastSwitchResult = 'failed'
        lastSwitchMessage = 'Maven switch failed, expected ' + environment + ', actual ' + currentMavenEnvironment() + ', status ' + result.status + ', output ' + result.output.trim()
        return false
    }

    lastSwitchResult = 'ok'
    lastSwitchMessage = 'Maven switched to ' + environment
    return true
}

function currentGlobalJDK() {
    const fileManager = $.NSFileManager.defaultManager
    const versionFile = homePath + '/.jenv/version'
    if (!fileManager.fileExistsAtPath(versionFile)) {
        return 'not set'
    }

    const content = $.NSString.stringWithContentsOfFile(versionFile)
    return content ? ObjC.unwrap(content).trim() : 'not set'
}

function setGlobalJDK(version) {
    const result = runShell(shellQuote(jenvPath) + ' global ' + shellQuote(version))
    const actual = currentGlobalJDK()
    if (result.status !== 0 || actual !== version) {
        lastSwitchResult = 'failed'
        lastSwitchMessage = 'Global JDK switch failed, expected ' + version + ', actual ' + actual + ', status ' + result.status + ', output ' + result.output.trim()
        return false
    }

    lastSwitchResult = 'ok'
    lastSwitchMessage = 'Global JDK switched to ' + version
    return true
}

function currentProjectJDK() {
    if (!selectedProjectPath) {
        return 'not selected'
    }

    const fileManager = $.NSFileManager.defaultManager
    const versionFile = selectedProjectPath + '/.java-version'
    if (!fileManager.fileExistsAtPath(versionFile)) {
        return 'not set'
    }

    const content = $.NSString.stringWithContentsOfFile(versionFile)
    return content ? ObjC.unwrap(content).trim() : 'not set'
}

function setProjectJDK(version) {
    if (!selectedProjectPath) {
        lastSwitchResult = 'failed'
        lastSwitchMessage = 'Project path is not selected'
        return false
    }

    const versionFile = selectedProjectPath + '/.java-version'
    const content = $.NSString.stringWithString(version)
    const wrote = content.writeToFileAtomicallyEncodingError(versionFile, true, $.NSUTF8StringEncoding, null)
    const actual = currentProjectJDK()
    if (!wrote || actual !== version) {
        lastSwitchResult = 'failed'
        lastSwitchMessage = 'Project JDK switch failed, expected ' + version + ', actual ' + actual + ', write result ' + wrote
        return false
    }

    lastSwitchResult = 'ok'
    lastSwitchMessage = 'Project JDK switched to ' + version
    return true
}

function choosePath(canChooseFiles, canChooseDirectories, message) {
    const panel = $.NSOpenPanel.openPanel
    panel.canChooseDirectories = canChooseDirectories
    panel.canChooseFiles = canChooseFiles
    panel.allowsMultipleSelection = false
    panel.prompt = 'Choose'
    panel.message = message

    const response = panel.runModal
    if (response === $.NSModalResponseOK) {
        return ObjC.unwrap(panel.URLs.firstObject.path)
    }
    return null
}

function chooseProject() {
    const path = choosePath(false, true, 'Select project directory')
    if (path) {
        selectedProjectPath = path
        userDefaults.setObjectForKey(selectedProjectPath, 'selectedProjectPath')
    }
}

function chooseJenvPath() {
    const path = choosePath(true, false, 'Select jenv executable')
    if (path) {
        jenvPath = path
        userDefaults.setObjectForKey(jenvPath, 'jenvPath')
    }
}

function chooseMavenConfPath() {
    const path = choosePath(false, true, 'Select Maven conf directory')
    if (path) {
        mavenGlobalConfPath = path
        mavenActivePath = mavenGlobalConfPath + '/settings.xml'
        userDefaults.setObjectForKey(mavenGlobalConfPath, 'mavenConfPath')
    }
}

function resetPaths() {
    jenvPath = defaultJenvPath
    mavenGlobalConfPath = defaultMavenConfPath
    mavenActivePath = mavenGlobalConfPath + '/settings.xml'
    userDefaults.setObjectForKey(jenvPath, 'jenvPath')
    userDefaults.setObjectForKey(mavenGlobalConfPath, 'mavenConfPath')
}

function addStatusItem(title) {
    const item = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(title, '', '')
    item.enabled = false
    statusMenu.addItem(item)
    return item
}

function makePanelLabel(text, frame, fontSize, bold, color) {
    const label = $.NSTextField.alloc.initWithFrame(frame)
    label.stringValue = text
    label.editable = false
    label.selectable = false
    label.bezeled = false
    label.drawsBackground = false
    label.font = bold ? $.NSFont.boldSystemFontOfSize(fontSize) : $.NSFont.systemFontOfSize(fontSize)
    label.textColor = color || $.NSColor.labelColor
    label.alignment = $.NSTextAlignmentLeft
    return label
}

function makePanelPathLabel(text, frame) {
    const label = makePanelLabel(text, frame, 10, false, $.NSColor.secondaryLabelColor)
    label.cell.lineBreakMode = $.NSLineBreakByTruncatingMiddle
    label.cell.wraps = false
    label.cell.truncatesLastInLine = true
    return label
}

function makePanelButton(title, action, frame, identifier) {
    const button = $.NSButton.alloc.initWithFrame(frame)
    button.title = title
    button.bezelStyle = $.NSRoundedBezelStyle
    button.font = $.NSFont.systemFontOfSize(12)
    button.controlSize = $.NSControlSizeSmall
    button.contentTintColor = $.NSColor.controlAccentColor
    button.target = delegate
    button.action = action
    button.keyEquivalent = ''
    if (identifier) {
        button.identifier = identifier
    }
    return button
}

function makePanelTextButton(title, action, frame) {
    const button = $.NSButton.alloc.initWithFrame(frame)
    button.title = title
    button.bordered = false
    button.font = $.NSFont.systemFontOfSize(12)
    button.contentTintColor = $.NSColor.secondaryLabelColor
    button.target = delegate
    button.action = action
    button.keyEquivalent = ''
    button.alignment = $.NSTextAlignmentRight
    return button
}

function makePanelCard(frame) {
    const box = $.NSBox.alloc.initWithFrame(frame)
    box.boxType = $.NSBoxCustom
    box.fillColor = $.NSColor.quaternarySystemFillColor
    box.borderColor = $.NSColor.separatorColor
    box.cornerRadius = 8
    box.borderWidth = 0.5
    return box
}

function makeSegmentedControl(labels, action, frame, selectedSegment) {
    const control = $.NSSegmentedControl.alloc.initWithFrame(frame)
    control.segmentCount = labels.length
    for (let index = 0; index < labels.length; index++) {
        control.setLabelForSegment(labels[index], index)
    }
    control.target = delegate
    control.action = action
    control.setSelectedSegment(selectedSegment)
    control.selectedSegmentBezelColor = $.NSColor.controlAccentColor
    control.controlSize = $.NSControlSizeSmall
    return control
}

function makeEditMainMenu() {
    const mainMenu = $.NSMenu.alloc.initWithTitle('MainMenu')
    const editMenuItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Edit', '', '')
    const editMenu = $.NSMenu.alloc.initWithTitle('Edit')
    const copyItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Copy', 'copy:', 'c')
    copyItem.keyEquivalentModifierMask = $.NSEventModifierFlagCommand
    const pasteItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Paste', 'paste:', 'v')
    pasteItem.keyEquivalentModifierMask = $.NSEventModifierFlagCommand
    const selectAllItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Select All', 'selectAll:', 'a')
    selectAllItem.keyEquivalentModifierMask = $.NSEventModifierFlagCommand
    editMenu.addItem(copyItem)
    editMenu.addItem(pasteItem)
    editMenu.addItem(selectAllItem)
    editMenuItem.submenu = editMenu
    mainMenu.addItem(editMenuItem)
    return mainMenu
}

function applyPanelAppearance() {
    if (panelAppearance === 'light') {
        panel.appearance = $.NSAppearance.appearanceNamed('NSAppearanceNameAqua')
    } else if (panelAppearance === 'dark') {
        panel.appearance = $.NSAppearance.appearanceNamed('NSAppearanceNameDarkAqua')
    } else {
        panel.appearance = $.NSAppearance.currentAppearance
    }
}

function updateCurrentEnvironmentCard() {
    if (!currentGlobalEnvironmentCard || !currentProjectEnvironmentCard || !currentMavenEnvironmentCard) {
        return
    }

    currentGlobalKeyLabel.stringValue = panelText('globalJDK')
    currentProjectKeyLabel.stringValue = panelText('projectJDK')
    currentMavenKeyLabel.stringValue = panelText('maven')
    currentGlobalValueLabel.stringValue = currentGlobalJDK()
    currentProjectValueLabel.stringValue = currentProjectJDK()
    currentMavenValueLabel.stringValue = currentMavenEnvironment()
}

function clearView(view) {
    const subviews = view.subviews
    for (let index = subviews.count - 1; index >= 0; index--) {
        subviews.objectAtIndex(index).performSelector('removeFromSuperview')
    }
}

function layoutPanelForRoute(route) {
    const contentHeight = 234
    const height = 408
    const contentY = route === 'timestamp' ? 64 : 42
    currentGlobalEnvironmentCard.frame = $.NSMakeRect(20, height - 80, 100, 64)
    currentProjectEnvironmentCard.frame = $.NSMakeRect(130, height - 80, 100, 64)
    currentMavenEnvironmentCard.frame = $.NSMakeRect(240, height - 80, 100, 64)
    routeSegmentedControl.frame = $.NSMakeRect(20, height - 120, 320, 28)
    timestampBackButton.frame = $.NSMakeRect(0, 0, 72, 28)
    panelContentViews[route].frame = $.NSMakeRect(20, contentY, 320, contentHeight)
    bottomActionView.frame = $.NSMakeRect(20, 14, 320, 28)
}

function addEnvironmentRow(card, title, value, options, action, y) {
    const titleLabel = makePanelLabel(title, $.NSMakeRect(16, y + 20, 128, 16), 12, true)
    card.contentView.addSubview(titleLabel)

    if (options && options.length > 0) {
        const popup = $.NSPopUpButton.alloc.initWithFrame($.NSMakeRect(176, y + 14, 128, 28))
        popup.addItemsWithTitles(options)
        popup.selectItemWithTitle(value)
        popup.target = delegate
        popup.action = action
        popup.controlSize = $.NSControlSizeSmall
        card.contentView.addSubview(popup)
    } else {
        const unavailableLabel = makePanelLabel(value, $.NSMakeRect(176, y + 20, 128, 16), 11, false, $.NSColor.tertiaryLabelColor)
        unavailableLabel.alignment = $.NSTextAlignmentRight
        card.contentView.addSubview(unavailableLabel)
    }
}

function addEnvironmentSection() {
    const globalJDK = currentGlobalJDK()
    const projectJDK = currentProjectJDK()
    const mavenEnvironment = currentMavenEnvironment()
    const jenvVersions = listJenvVersions()
    const mavenEnvironments = listMavenEnvironments()
    const projectOptions = jenvVersions

    const globalJDKCard = makePanelCard($.NSMakeRect(0, 178, 320, 56))
    const projectJDKCard = makePanelCard($.NSMakeRect(0, 78, 320, 88))
    const mavenCard = makePanelCard($.NSMakeRect(0, 10, 320, 56))
    addEnvironmentRow(globalJDKCard, panelText('globalJDK'), globalJDK, jenvVersions, 'selectGlobalJDK:', 0)
    addEnvironmentRow(mavenCard, panelText('maven'), mavenEnvironment, mavenEnvironments, 'selectMaven:', 0)

    const projectTitle = makePanelLabel(panelText('projectJDK'), $.NSMakeRect(16, 64, 120, 16), 12, true)
    const projectPathLabel = makePanelPathLabel(selectedProjectPath || panelText('notSelected'), $.NSMakeRect(16, 46, 168, 12))
    const chooseProjectButton = makePanelButton(panelText('chooseProject'), 'chooseProject:', $.NSMakeRect(184, 42, 120, 28))
    const projectPopup = $.NSPopUpButton.alloc.initWithFrame($.NSMakeRect(16, 8, 288, 28))
    projectPopup.addItemsWithTitles(projectOptions)
    projectPopup.selectItemWithTitle(projectJDK)
    projectPopup.target = delegate
    projectPopup.action = 'selectProjectJDK:'
    projectPopup.controlSize = $.NSControlSizeSmall
    projectPopup.enabled = projectOptions.length > 0
    projectJDKCard.contentView.addSubview(projectTitle)
    projectJDKCard.contentView.addSubview(projectPathLabel)
    projectJDKCard.contentView.addSubview(chooseProjectButton)
    projectJDKCard.contentView.addSubview(projectPopup)
    panelContentView.addSubview(globalJDKCard)
    panelContentView.addSubview(projectJDKCard)
    panelContentView.addSubview(mavenCard)
}

function addSettingsCard(title, control, frame) {
    const card = makePanelCard(frame)
    let controlY = 8
    let titleY = 24
    if (control) {
        controlY = Math.round((frame.size.height - control.frame.size.height) / 2)
        titleY = controlY + Math.round((control.frame.size.height - 16) / 2)
    }
    const titleLabel = makePanelLabel(title, $.NSMakeRect(16, titleY, 160, 16), 12, true)
    card.contentView.addSubview(titleLabel)
    if (control) {
        control.frame = $.NSMakeRect(frame.size.width - control.frame.size.width - 16, controlY, control.frame.size.width, control.frame.size.height)
        card.contentView.addSubview(control)
    }
    panelContentView.addSubview(card)
}

function addSettingsPathCard() {
    const card = makePanelCard($.NSMakeRect(0, 10, 320, 80))
    const title = makePanelLabel(panelText('paths'), $.NSMakeRect(16, 56, 120, 16), 12, true)
    const jenvPathLabel = makePanelPathLabel(jenvPath, $.NSMakeRect(16, 34, 192, 12))
    const jenvPathButton = makePanelButton(panelText('choose'), 'chooseJenvPath:', $.NSMakeRect(216, 30, 88, 24), 'jenv')
    const mavenConfPathLabel = makePanelPathLabel(mavenGlobalConfPath, $.NSMakeRect(16, 8, 192, 12))
    const mavenConfPathButton = makePanelButton(panelText('choose'), 'chooseMavenConfPath:', $.NSMakeRect(216, 4, 88, 24), 'maven')
    card.contentView.addSubview(title)
    card.contentView.addSubview(jenvPathLabel)
    card.contentView.addSubview(jenvPathButton)
    card.contentView.addSubview(mavenConfPathLabel)
    card.contentView.addSubview(mavenConfPathButton)
    panelContentView.addSubview(card)
}

function addTimestampCard(title, value, control, frame, editable) {
    const card = makePanelCard(frame)
    panelContentView.addSubview(card)
    let controlY = Math.round((frame.size.height - 28) / 2)
    let titleY = Math.round((frame.size.height - 16) / 2)
    if (control) {
        controlY = Math.round((frame.size.height - control.frame.size.height) / 2)
        titleY = controlY + Math.round((control.frame.size.height - 16) / 2)
    }
    const titleLabel = makePanelLabel(title, $.NSMakeRect(16, titleY, 48, 16), 12, true)
    card.contentView.addSubview(titleLabel)

    if (editable) {
        const field = $.NSTextField.alloc.initWithFrame($.NSMakeRect(72, 18, frame.size.width - 88, 28))
        field.placeholderString = panelText('inputPlaceholder')
        field.font = $.NSFont.systemFontOfSize(12)
        field.delegate = delegate
        field.bezelStyle = $.NSTextFieldRoundedBezel
        card.contentView.addSubview(field)
        return field
    }

    if (control) {
        control.frame = $.NSMakeRect(frame.size.width - control.frame.size.width - 16, controlY, control.frame.size.width, control.frame.size.height)
        card.contentView.addSubview(control)
    }

    let valueWidth = frame.size.width - 88
    if (control) {
        valueWidth = frame.size.width - control.frame.size.width - 96
    }
    const valueY = control ? controlY + Math.round((control.frame.size.height - 16) / 2) : titleY
    const valueLabel = makePanelLabel(value, $.NSMakeRect(72, valueY, valueWidth, 16), 13, false, $.NSColor.labelColor)
    valueLabel.selectable = true
    valueLabel.cell.wraps = true
    card.contentView.addSubview(valueLabel)
    return valueLabel
}

function buildPanelContent() {
    if (panelRoute === 'environment') {
        addEnvironmentSection()
    } else if (panelRoute === 'tools') {
        const timestampCard = makePanelCard($.NSMakeRect(0, 170, 320, 64))
        const timestampTitle = makePanelLabel(panelText('timestamp'), $.NSMakeRect(16, 24, 184, 16), 12, true)
        const openButton = makePanelButton(panelText('open'), 'openTimestampTool:', $.NSMakeRect(216, 18, 88, 28), 'timestamp')
        timestampCard.contentView.addSubview(timestampTitle)
        timestampCard.contentView.addSubview(openButton)
        panelContentView.addSubview(timestampCard)
    } else if (panelRoute === 'settings') {
        const startupSwitch = $.NSSwitch.alloc.initWithFrame($.NSMakeRect(0, 0, 40, 22))
        startupSwitch.state = loginItemEnabled ? 1 : 0
        startupSwitch.target = delegate
        startupSwitch.action = 'setLoginItemEnabled:'
        addSettingsCard(panelText('startup'), startupSwitch, $.NSMakeRect(0, 194, 320, 40))

        const languageControl = makeSegmentedControl(['中文', 'English'], 'setPanelLanguage:', $.NSMakeRect(0, 0, 128, 28), panelLanguage === 'en' ? 1 : 0)
        addSettingsCard(panelText('language'), languageControl, $.NSMakeRect(0, 146, 320, 40))

        const appearanceControl = makeSegmentedControl([panelText('system'), panelText('light'), panelText('dark')], 'setPanelAppearance:', $.NSMakeRect(0, 0, 160, 28), panelAppearance === 'light' ? 1 : panelAppearance === 'dark' ? 2 : 0)
        addSettingsCard(panelText('appearance'), appearanceControl, $.NSMakeRect(0, 98, 320, 40))

        addSettingsPathCard()
    } else if (panelRoute === 'timestamp') {
        timestampInputField = addTimestampCard(panelText('input'), '', null, $.NSMakeRect(0, 170, 320, 64), true)
        timestampInputField.stringValue = timestampInput

        const unitControl = makeSegmentedControl([panelText('seconds'), panelText('milliseconds')], 'setTimestampUnit:', $.NSMakeRect(0, 0, 128, 28), timestampUnit === 'milliseconds' ? 1 : 0)
        addTimestampCard(panelText('unit'), '', unitControl, $.NSMakeRect(0, 90, 320, 64), false)

        timestampResultField = addTimestampCard(panelText('result'), timestampResult, timestampCopyButton, $.NSMakeRect(0, 10, 320, 64), false)
        updateTimestampResult()
    }
}

function rebuildPanelContent() {
    const route = panelRoute
    const previousContentView = panelContentViews[route] || panelContentView
    const replacementView = createPanelContentView(route)
    replacementView.hidden = false
    panelView.addSubview(replacementView)
    if (previousContentView) {
        previousContentView.performSelector('removeFromSuperview')
    }
    panelContentViews[route] = replacementView
    panelContentView = replacementView
}

function createPanelContentView(route) {
    const previousRoute = panelRoute
    const previousContentView = panelContentView
    panelRoute = route
    panelContentView = $.NSView.alloc.initWithFrame($.NSMakeRect(20, route === 'timestamp' ? 64 : 42, 320, 234))
    buildPanelContent()
    const view = panelContentView
    panelRoute = previousRoute
    panelContentView = previousContentView
    return view
}

function rebuildAllPanelContent() {
    const routes = ['environment', 'tools', 'settings', 'timestamp']
    for (const route of routes) {
        const replacementView = createPanelContentView(route)
        replacementView.hidden = route !== panelRoute
        panelView.addSubview(replacementView)
        const previousContentView = panelContentViews[route]
        if (previousContentView) {
            previousContentView.performSelector('removeFromSuperview')
        }
        panelContentViews[route] = replacementView
    }
    panelContentView = panelContentViews[panelRoute]
}

function refreshPanelAfterStateChange() {
    rebuildMenu()
    rebuildAllPanelContent()
}

function switchPanelRoute(route) {
    panelRoute = route
    layoutPanelForRoute(route)
    for (const key in panelContentViews) {
        panelContentViews[key].hidden = key !== route
    }
    panelContentView = panelContentViews[route]
    routeSegmentedControl.hidden = route === 'timestamp'
    timestampBackButton.hidden = route !== 'timestamp'
    timestampCopyButton.hidden = route !== 'timestamp'

    if (route !== 'timestamp') {
        routeSegmentedControl.setSelectedSegment(route === 'tools' ? 1 : route === 'settings' ? 2 : 0)
        routeSegmentedControl.selectedSegmentBezelColor = $.NSColor.controlAccentColor
    }

}

function initializePanel() {
    app.mainMenu = makeEditMainMenu()
    panelViewController.view = panelView
    panel.contentViewController = panelViewController
    panel.contentSize = $.NSMakeSize(360, 408)
    panelViewController.preferredContentSize = $.NSMakeSize(360, 408)
    panel.behavior = $.NSPopoverBehaviorTransient
    panel.animates = true
    applyPanelAppearance()

    panelView.blendingMode = $.NSVisualEffectBlendingModeBehindWindow
    panelView.material = $.NSVisualEffectMaterialWindowBackground
    panelView.state = $.NSVisualEffectStateActive

    currentGlobalEnvironmentCard = makePanelCard($.NSMakeRect(20, 328, 100, 64))
    currentProjectEnvironmentCard = makePanelCard($.NSMakeRect(130, 328, 100, 64))
    currentMavenEnvironmentCard = makePanelCard($.NSMakeRect(240, 328, 100, 64))
    currentGlobalKeyLabel = makePanelLabel(panelText('globalJDK'), $.NSMakeRect(12, 40, 76, 12), 10, false, $.NSColor.secondaryLabelColor)
    currentProjectKeyLabel = makePanelLabel(panelText('projectJDK'), $.NSMakeRect(12, 40, 76, 12), 10, false, $.NSColor.secondaryLabelColor)
    currentMavenKeyLabel = makePanelLabel(panelText('maven'), $.NSMakeRect(12, 40, 76, 12), 10, false, $.NSColor.secondaryLabelColor)
    currentGlobalValueLabel = makePanelLabel(currentGlobalJDK(), $.NSMakeRect(12, 16, 76, 16), 12, false)
    currentProjectValueLabel = makePanelLabel(currentProjectJDK(), $.NSMakeRect(12, 16, 76, 16), 12, false)
    currentMavenValueLabel = makePanelLabel(currentMavenEnvironment(), $.NSMakeRect(12, 16, 76, 16), 12, false)
    currentGlobalEnvironmentCard.contentView.addSubview(currentGlobalKeyLabel)
    currentGlobalEnvironmentCard.contentView.addSubview(currentGlobalValueLabel)
    currentProjectEnvironmentCard.contentView.addSubview(currentProjectKeyLabel)
    currentProjectEnvironmentCard.contentView.addSubview(currentProjectValueLabel)
    currentMavenEnvironmentCard.contentView.addSubview(currentMavenKeyLabel)
    currentMavenEnvironmentCard.contentView.addSubview(currentMavenValueLabel)
    panelView.addSubview(currentGlobalEnvironmentCard)
    panelView.addSubview(currentProjectEnvironmentCard)
    panelView.addSubview(currentMavenEnvironmentCard)

    routeSegmentedControl = makeSegmentedControl([panelText('environment'), panelText('tools'), panelText('settings')], 'selectPanelRoute:', $.NSMakeRect(20, 288, 320, 28), 0)
    panelView.addSubview(routeSegmentedControl)

    timestampBackButton = makePanelButton(panelText('back'), 'switchPanelRoute:', $.NSMakeRect(0, 0, 72, 28), 'tools')
    timestampBackButton.hidden = true

    timestampCopyButton = makePanelButton(panelText('copy'), 'copyTimestampResult:', $.NSMakeRect(232, 18, 72, 28))
    timestampCopyButton.hidden = true
    rebuildAllPanelContent()

    bottomActionView = $.NSView.alloc.initWithFrame($.NSMakeRect(20, 14, 320, 28))
    bottomActionView.addSubview(timestampBackButton)
    quitButton = makePanelButton(panelText('quit'), 'quit:', $.NSMakeRect(248, 0, 72, 28), 'quit')
    bottomActionView.addSubview(quitButton)
    panelView.addSubview(bottomActionView)

    statusItem.button.target = delegate
    statusItem.button.action = 'togglePanel:'
    updateCurrentEnvironmentCard()
    switchPanelRoute(panelRoute)
    registerPanelEventMonitor()
}

function registerPanelEventMonitor() {
    if (panelEventMonitor) {
        return
    }

    panelEventMonitor = $.NSEvent.addGlobalMonitorForEventsMatchingMaskHandler($.NSEventMaskLeftMouseDown, function (event) {
        if (panel.isShown) {
            panel.close()
        }
    })
}

function rebuildMenu() {
    statusMenu.removeAllItems
    updateCurrentEnvironmentCard()

    const jenvVersions = listJenvVersions()
    const jenvAvailable = jenvVersions.length > 0
    const mavenEnvironments = listMavenEnvironments()
    const mavenAvailable = mavenEnvironments.length > 0

    const globalJDK = jenvAvailable ? currentGlobalJDK() : 'unavailable'
    const projectJDK = currentProjectJDK()
    const mavenEnvironment = mavenAvailable ? currentMavenEnvironment() : 'unavailable'
    const menuTitle = 'JDK ' + globalJDK + ' / Maven ' + mavenEnvironment + (lastSwitchResult === 'failed' ? ' !' : '')
    statusItem.button.title = menuTitle

    addStatusItem('Global JDK: ' + globalJDK)
    addStatusItem('Project Path: ' + (selectedProjectPath ? selectedProjectPath : 'not selected'))
    addStatusItem('Project JDK: ' + projectJDK)
    addStatusItem('Maven: ' + mavenEnvironment)
    addStatusItem('Last Switch: ' + lastSwitchResult)
    if (lastSwitchMessage) {
        addStatusItem('Switch Detail: ' + lastSwitchMessage)
    }
    statusMenu.addItem($.NSMenuItem.separatorItem)

    const globalJDKMenu = $.NSMenu.alloc.initWithTitle('Global JDK')
    if (jenvAvailable) {
        for (const version of jenvVersions) {
            const item = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(version, 'selectGlobalJDK:', '')
            item.target = delegate
            item.enabled = true
            item.state = version === globalJDK ? 1 : 0
            globalJDKMenu.addItem(item)
        }
    } else {
        const unavailableItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('unavailable', '', '')
        unavailableItem.enabled = false
        globalJDKMenu.addItem(unavailableItem)
    }

    const projectJDKMenu = $.NSMenu.alloc.initWithTitle('Project JDK')
    const chooseProjectItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Choose Project...', 'chooseProject:', '')
    chooseProjectItem.target = delegate
    chooseProjectItem.enabled = true
    projectJDKMenu.addItem(chooseProjectItem)
    if (jenvAvailable) {
        for (const version of jenvVersions) {
            const item = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(version, 'selectProjectJDK:', '')
            item.target = delegate
            item.enabled = true
            item.state = version === projectJDK ? 1 : 0
            projectJDKMenu.addItem(item)
        }
    } else {
        const unavailableItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('unavailable', '', '')
        unavailableItem.enabled = false
        projectJDKMenu.addItem(unavailableItem)
    }

    const mavenMenu = $.NSMenu.alloc.initWithTitle('Maven')
    if (mavenAvailable) {
        for (const environment of mavenEnvironments) {
            const item = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(environment, 'selectMaven:', '')
            item.target = delegate
            item.enabled = true
            item.state = environment === mavenEnvironment ? 1 : 0
            mavenMenu.addItem(item)
        }
    } else {
        const unavailableItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('unavailable', '', '')
        unavailableItem.enabled = false
        mavenMenu.addItem(unavailableItem)
    }

    const pathsMenu = $.NSMenu.alloc.initWithTitle('Paths')
    const chooseJenvPathItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Choose jenv Path...', 'chooseJenvPath:', '')
    chooseJenvPathItem.target = delegate
    chooseJenvPathItem.enabled = true
    pathsMenu.addItem(chooseJenvPathItem)

    const chooseMavenConfPathItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Choose Maven conf Path...', 'chooseMavenConfPath:', '')
    chooseMavenConfPathItem.target = delegate
    chooseMavenConfPathItem.enabled = true
    pathsMenu.addItem(chooseMavenConfPathItem)

    const resetPathsItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Reset Paths', 'resetPaths:', '')
    resetPathsItem.target = delegate
    resetPathsItem.enabled = true
    pathsMenu.addItem(resetPathsItem)

    const globalJDKItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Global JDK', '', '')
    globalJDKItem.enabled = true
    globalJDKItem.submenu = globalJDKMenu
    statusMenu.addItem(globalJDKItem)

    const projectJDKItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Project JDK', '', '')
    projectJDKItem.enabled = true
    projectJDKItem.submenu = projectJDKMenu
    statusMenu.addItem(projectJDKItem)

    const mavenItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Maven', '', '')
    mavenItem.enabled = true
    mavenItem.submenu = mavenMenu
    statusMenu.addItem(mavenItem)

    const pathsItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Paths', '', '')
    pathsItem.enabled = true
    pathsItem.submenu = pathsMenu
    statusMenu.addItem(pathsItem)

    statusMenu.addItem($.NSMenuItem.separatorItem)
    const refreshItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Refresh', 'refresh:', '')
    refreshItem.target = delegate
    statusMenu.addItem(refreshItem)

    const quitItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent('Quit', 'quit:', '')
    quitItem.target = delegate
    statusMenu.addItem(quitItem)

    logLine('MENU_ITEMS=' + statusMenu.numberOfItems + ', STATUS_MENU_SET=yes')
    logLine('MENU_TITLE=' + menuTitle)
    logLine('CURRENT_STATE=Global JDK: ' + globalJDK + ', Project Path: ' + (selectedProjectPath ? selectedProjectPath : 'not selected') + ', Project JDK: ' + projectJDK + ', Maven: ' + mavenEnvironment)
    logLine('MAVEN_TARGET=' + mavenActivePath)
    logLine('PATH_SETTINGS=jenv=' + jenvPath + ', maven=' + mavenGlobalConfPath)
    logLine('SETTINGS_MENU=yes')
    logLine('JENV_AVAILABLE=' + (jenvAvailable ? 'yes' : 'no'))
    logLine('MAVEN_AVAILABLE=' + (mavenAvailable ? 'yes' : 'no'))
    logLine('JENV_VERSIONS=' + jenvVersions.join(','))
    logLine('MAVEN_ENVIRONMENTS=' + mavenEnvironments.join(','))
    logLine('LAST_SWITCH=' + lastSwitchResult)
    logLine('LAST_SWITCH_MESSAGE=' + lastSwitchMessage)
}

ObjC.registerSubclass({
    name: 'EnvSwitcherDelegate',
    superclass: 'NSObject',
    methods: {
        'selectGlobalJDK:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                setGlobalJDK(ObjC.unwrap(sender.title))
                refreshPanelAfterStateChange()
            }
        },
        'selectProjectJDK:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                if (ObjC.unwrap(sender.title) === panelText('chooseProject')) {
                    chooseProject()
                    refreshPanelAfterStateChange()
                    return
                }
                if (!selectedProjectPath) {
                    chooseProject()
                }
                if (selectedProjectPath) {
                    setProjectJDK(ObjC.unwrap(sender.title))
                    refreshPanelAfterStateChange()
                }
            }
        },
        'selectMaven:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                setMavenEnvironment(ObjC.unwrap(sender.title))
                refreshPanelAfterStateChange()
            }
        },
        'chooseProject:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseProject()
                refreshPanelAfterStateChange()
            }
        },
        'chooseJenvPath:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseJenvPath()
                refreshPanelAfterStateChange()
            }
        },
        'chooseMavenConfPath:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseMavenConfPath()
                refreshPanelAfterStateChange()
            }
        },
        'resetPaths:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                resetPaths()
                refreshPanelAfterStateChange()
            }
        },
        'refresh:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                refreshPanelAfterStateChange()
            }
        },
        'menuNeedsUpdate:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                rebuildMenu()
            }
        },
        'togglePanel:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                if (panel.isShown) {
                    panel.close()
                } else {
                    app.activateIgnoringOtherApps(true)
                    applyPanelAppearance()
                    refreshPanelAfterStateChange()
                    panel.showRelativeToRectOfViewPreferredEdge($.NSZeroRect, statusItem.button, $.NSMinYEdge)
                    panel.contentViewController.view.window.makeKeyAndOrderFront(null)
                }
            }
        },
        'switchPanelRoute:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                switchPanelRoute(ObjC.unwrap(sender.identifier) || 'environment')
            }
        },
        'selectPanelRoute:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                const segment = Number(routeSegmentedControl.selectedSegment)
                switchPanelRoute(segment === 1 ? 'tools' : segment === 2 ? 'settings' : 'environment')
            }
        },
        'openTimestampTool:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                switchPanelRoute('timestamp')
            }
        },
        'setTimestampUnit:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                timestampUnit = Number(sender.selectedSegment) === 1 ? 'milliseconds' : 'seconds'
                updateTimestampResult()
            }
        },
        'setPanelLanguage:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                panelLanguage = Number(sender.selectedSegment) === 1 ? 'en' : 'zh-CN'
                userDefaults.setObjectForKey(panelLanguage, 'language')
                routeSegmentedControl.setLabelForSegment(panelText('environment'), 0)
                routeSegmentedControl.setLabelForSegment(panelText('tools'), 1)
                routeSegmentedControl.setLabelForSegment(panelText('settings'), 2)
                timestampBackButton.title = panelText('back')
                timestampCopyButton.title = panelText('copy')
                quitButton.title = panelText('quit')
                updateCurrentEnvironmentCard()
                rebuildAllPanelContent()
            }
        },
        'setPanelAppearance:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                const segment = Number(sender.selectedSegment)
                panelAppearance = segment === 1 ? 'light' : segment === 2 ? 'dark' : 'system'
                userDefaults.setObjectForKey(panelAppearance, 'appearance')
                applyPanelAppearance()
            }
        },
        'setLoginItemEnabled:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                setLoginItemEnabled(Number(sender.state) === 1)
                sender.state = loginItemEnabled ? 1 : 0
            }
        },
        'copyTimestampResult:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                runShell('printf %s ' + shellQuote(timestampResult) + ' | /usr/bin/pbcopy')
            }
        },
        'controlTextDidChange:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                updateTimestampResult()
            }
        },
        'quit:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                app.terminate(null)
            }
        }
    }
})

const delegate = $.EnvSwitcherDelegate.alloc.init
statusMenu.delegate = delegate

logLine('DELEGATE_READY')
initializePanel()
rebuildMenu()
logLine('BEFORE_APP_RUN')
app.run
