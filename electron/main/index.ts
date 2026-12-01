import { electronApp, optimizer, platform } from '@electron-toolkit/utils'
import { app } from 'electron'
import { createAppMenu } from './core/menu'
import { initAutoUpdater } from './core/updater'
import { createWindow, mainWindow } from './window'

function handleDeepLink(argv: string[]) {
  const link = argv.find((arg) => arg.startsWith('aonsoku://'))
  if (!link || !mainWindow || mainWindow.isDestroyed()) return

  const contents = mainWindow.webContents
  const send = () => contents.send('deep-link', link)

  if (contents.isLoading()) {
    contents.once('did-finish-load', send)
  } else {
    send()
  }
}

export let isQuitting = false

const currentDesktop = process.env.XDG_CURRENT_DESKTOP ?? ''

if (platform.isLinux && currentDesktop.toLowerCase().includes('gnome')) {
  process.env.XDG_CURRENT_DESKTOP = 'Unity'
}

app.setAsDefaultProtocolClient('aonsoku')

const instanceLock = app.requestSingleInstanceLock()

if (!instanceLock) {
  app.quit()
} else {
  createAppMenu()

  app.on('second-instance', (_event, argv) => {
    if (!mainWindow || mainWindow.isDestroyed()) return

    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    } else if (!mainWindow.isVisible()) {
      mainWindow.show()
    }

    mainWindow.focus()
    handleDeepLink(argv)
  })

  app.on('open-url', (event, url) => {
    event.preventDefault()
    handleDeepLink([url])
  })

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.victoralvesf.aonsoku')

    initAutoUpdater()
    createWindow()
    handleDeepLink(process.argv)
  })

  app.on('activate', function () {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow()
      return
    }

    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    } else if (!mainWindow.isVisible()) {
      mainWindow.show()
    }

    mainWindow.focus()
  })

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)

    window.webContents.on('before-input-event', (event, input) => {
      if (input.key === 'F11') {
        event.preventDefault()
      }
    })
  })

  app.on('before-quit', () => {
    isQuitting = true
  })

  app.on('window-all-closed', () => {
    if (!platform.isMacOS) {
      app.quit()
    }
  })
}
