const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browser', {
  send: (name, arg) => ipcRenderer.send('action', name, arg),
  suggest: (q) => ipcRenderer.invoke('suggest', q),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onFocusAddress: (fn) => ipcRenderer.on('focus-address', () => fn()),
});
