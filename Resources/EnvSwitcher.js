ObjC.import('Cocoa')

const app = $.NSApplication.sharedApplication
const statusItem = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength)
const statusMenu = $.NSMenu.alloc.initWithTitle('EnvSwitcher')
statusMenu.autoenablesItems = false
const homePath = ObjC.unwrap($.NSHomeDirectory())
const userDefaults = $.NSUserDefaults.alloc.initWithSuiteName('local.envswitcher')
const defaultJenvPath = '/opt/homebrew/bin/jenv'
const defaultMavenConfPath = '/usr/local/maven/conf'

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

function rebuildMenu() {
    statusMenu.removeAllItems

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

    statusItem.menu = statusMenu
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
                rebuildMenu()
            }
        },
        'selectProjectJDK:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                if (!selectedProjectPath) {
                    chooseProject()
                }
                if (selectedProjectPath) {
                    setProjectJDK(ObjC.unwrap(sender.title))
                    rebuildMenu()
                }
            }
        },
        'selectMaven:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                setMavenEnvironment(ObjC.unwrap(sender.title))
                rebuildMenu()
            }
        },
        'chooseProject:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseProject()
                rebuildMenu()
            }
        },
        'chooseJenvPath:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseJenvPath()
                rebuildMenu()
            }
        },
        'chooseMavenConfPath:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                chooseMavenConfPath()
                rebuildMenu()
            }
        },
        'resetPaths:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                resetPaths()
                rebuildMenu()
            }
        },
        'refresh:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                rebuildMenu()
            }
        },
        'menuNeedsUpdate:': {
            types: ['void', ['id']],
            implementation: function (sender) {
                rebuildMenu()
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
rebuildMenu()
logLine('BEFORE_APP_RUN')
app.run
