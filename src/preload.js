const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('secrethub', {
  version: () => ipcRenderer.invoke('app:version'),
  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),
});
