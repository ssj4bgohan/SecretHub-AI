const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('secrethub', {
  version: () => ipcRenderer.invoke('app:version'),
  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),
  pickFolder: () => ipcRenderer.invoke('folder:pick'),
  pickFiles: () => ipcRenderer.invoke('file:pick'),
  controlCursor: (pos) => ipcRenderer.send('control:cursor', pos),
  controlHide: () => ipcRenderer.send('control:hide'),
  controlMic: (on) => ipcRenderer.send('control:mic', on),
  micOff: () => ipcRenderer.send('control:mic-off'),
  onMicOff: (fn) => ipcRenderer.on('control:mic-off', fn),
  authState: () => ipcRenderer.invoke('auth:state'),
  authLogin: () => ipcRenderer.invoke('auth:login'),
  authActivate: (key) => ipcRenderer.invoke('auth:activate', key),
  skillsList: () => ipcRenderer.invoke('skills:list'),
  adminApi: (action, targetId) => ipcRenderer.invoke('admin:api', action, targetId),
  authCheck: () => ipcRenderer.invoke('auth:check'),
  authLogout: () => ipcRenderer.invoke('auth:logout'),
  rpc: (details) => ipcRenderer.send('rpc:set', details),
});
