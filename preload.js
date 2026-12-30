const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wesley', {
  get: () => ipcRenderer.invoke('get'),
  act: a => ipcRenderer.send('act', a),
  win: (what, x) => ipcRenderer.send('win', what, x),
  on: (name, fn) => { if (['state', 'event', 'page', 'pet', 'info'].includes(name)) ipcRenderer.on(name, (_, x) => fn(x)); }
});
