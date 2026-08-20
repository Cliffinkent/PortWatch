const { app, BrowserWindow, ipcMain, shell, clipboard } = require('electron')
const path = require('node:path')
const { killProcess, listListeningPorts } = require('./ports.cjs')

const isDev = !app.isPackaged

/** @type {BrowserWindow | null} */
let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 760,
    minHeight: 520,
    title: 'PortWatch',
    backgroundColor: '#c9e0ec',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 18 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  ipcMain.handle('ports:list', async () => listListeningPorts())

  ipcMain.handle('ports:kill', async (_event, pid) => killProcess(Number(pid)))

  ipcMain.handle('ports:openBrowser', async (_event, port, address) => {
    const host =
      !address || address === '*' || address === '0.0.0.0' || address === '::'
        ? 'localhost'
        : address === '::1'
          ? 'localhost'
          : address
    const url = `http://${host}:${port}`
    await shell.openExternal(url)
    return { ok: true, url }
  })

  ipcMain.handle('ports:openFolder', async (_event, folderPath) => {
    if (!folderPath || typeof folderPath !== 'string') {
      return { ok: false, error: 'No folder path available' }
    }
    const error = await shell.openPath(folderPath)
    if (error) return { ok: false, error }
    return { ok: true }
  })

  ipcMain.handle('clipboard:write', async (_event, text) => {
    clipboard.writeText(String(text ?? ''))
    return { ok: true }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
