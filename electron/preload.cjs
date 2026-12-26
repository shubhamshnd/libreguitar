const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('libreguitar', {
  load: () => ipcRenderer.invoke('load'),
  listSongs: () => ipcRenderer.invoke('songs:list'),
  saveProgress: (p) => ipcRenderer.invoke('progress:save', p),
  saveSong: (id, text) => ipcRenderer.invoke('songs:save', id, text),
  deleteSong: (id) => ipcRenderer.invoke('songs:delete', id),
  openFolder: () => ipcRenderer.invoke('songs:folder'),
  importSongs: () => ipcRenderer.invoke('songs:import'),
  youtube: (q) => ipcRenderer.invoke('open:youtube', q),
  record: (item) => ipcRenderer.send('record', item),
  askMic: () => ipcRenderer.invoke('mic:ask'),
  micSettings: () => ipcRenderer.invoke('mic:settings'),
  onSongsChanged: (cb) => { ipcRenderer.on('songs:changed', () => cb()); },
});
