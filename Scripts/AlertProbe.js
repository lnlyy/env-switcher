ObjC.import('Cocoa')

const alert = $.NSAlert.alloc.init
alert.messageText = 'Choose'
alert.addButtonWithTitle('One')
alert.addButtonWithTitle('Two')
const response = alert.runModal()
console.log(`response: ${response}`)
