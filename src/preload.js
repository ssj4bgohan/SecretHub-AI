const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('secrethub', {
  version: () => ipcRenderer.invoke('app:version'),
});
