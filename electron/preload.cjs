const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('portwatch', {
  listPorts: () => ipcRenderer.invoke('ports:list'),
  kill: (pid) => ipcRenderer.invoke('ports:kill', pid),
  openBrowser: (port, address) =>
    ipcRenderer.invoke('ports:openBrowser', port, address),
  openFolder: (folderPath) => ipcRenderer.invoke('ports:openFolder', folderPath),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
})
