ObjC.import('Cocoa')

const app = Application.currentApplication()
app.includeStandardAdditions = true

const output = app.doShellScript('echo hi')
console.log(output)
