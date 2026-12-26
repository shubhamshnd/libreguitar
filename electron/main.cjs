const { app, BrowserWindow, ipcMain, dialog, shell, session, systemPreferences } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const dataDir = () => app.getPath('userData');
const songsDir = () => path.join(dataDir(), 'songs');
const progressFile = () => path.join(dataDir(), 'progress.json');
const MAX_SONG_BYTES = 200_000;

/** Ids become file names, so never let one escape the songs folder. */
const songPath = (id) => {
  if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N}_ -]{0,80}$/u.test(id)) throw new Error('Bad song name');
  return path.join(songsDir(), id + '.txt');
};

/** Write then rename, so a crash mid-save cannot leave a half-written file. */
function writeSafe(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}

function readSongs() {
  fs.mkdirSync(songsDir(), { recursive: true });
  return fs.readdirSync(songsDir()).filter((f) => f.endsWith('.txt') && !f.startsWith('.')).flatMap((f) => {
    try {
      const p = path.join(songsDir(), f);
      if (fs.statSync(p).size > MAX_SONG_BYTES) return [];
      return [{ id: f.slice(0, -4).normalize('NFC'), text: fs.readFileSync(p, 'utf8') }];
    } catch { return []; }
  });
}

function readProgress() {
  let raw;
  try { raw = fs.readFileSync(progressFile(), 'utf8'); } catch { return null; }
  try { return JSON.parse(raw); } catch {
    // Keep the damaged file rather than overwriting someone's progress.
    try { fs.renameSync(progressFile(), progressFile() + '.damaged-' + Date.now()); } catch {}
    return null;
  }
}

// For tuning the listening on a real guitar: LIBREGUITAR_RECORD=1 keeps what the microphone hears, on this computer only.
const RECORD_LIMIT = 48000 * 4 * 600; // ten minutes
let recorded = 0;
const recordTo = process.env.LIBREGUITAR_RECORD ? new Date().toISOString().replace(/[:.]/g, '-') : null;
ipcMain.on('record', (_e, item) => {
  if (!recordTo || recorded > RECORD_LIMIT) return;
  const dir = path.join(dataDir(), 'recordings');
  fs.mkdirSync(dir, { recursive: true });
  if (item instanceof Float32Array) { recorded += item.byteLength; fs.appendFileSync(path.join(dir, recordTo + '.f32'), Buffer.from(item.buffer, item.byteOffset, item.byteLength)); }
  else if (typeof item === 'string') fs.appendFileSync(path.join(dir, recordTo + '.jsonl'), item.slice(0, 2000) + '\n');
});

ipcMain.handle('load', () => ({ progress: readProgress(), songs: readSongs(), recording: Boolean(recordTo) }));
ipcMain.handle('songs:list', () => readSongs());
ipcMain.handle('progress:save', (_e, p) => writeSafe(progressFile(), JSON.stringify(p, null, 1)));
ipcMain.handle('songs:save', (_e, id, text) => {
  if (typeof text !== 'string' || text.length > MAX_SONG_BYTES) throw new Error('Song is too long');
  fs.mkdirSync(songsDir(), { recursive: true });
  writeSafe(songPath(id), text);
});
ipcMain.handle('songs:delete', async (_e, id) => { const p = songPath(id); if (fs.existsSync(p)) await shell.trashItem(p); });
ipcMain.handle('songs:folder', () => { fs.mkdirSync(songsDir(), { recursive: true }); return shell.openPath(songsDir()); });
ipcMain.handle('songs:import', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
    title: 'Import songs', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Chord charts', extensions: ['txt', 'cho', 'crd', 'chopro', 'chordpro', 'pro'] }],
  });
  if (r.canceled) return [];
  return r.filePaths.filter((p) => fs.statSync(p).size <= MAX_SONG_BYTES).map((p) => ({ id: path.parse(p).name, text: fs.readFileSync(p, 'utf8') }));
});
ipcMain.handle('open:youtube', (_e, q) => shell.openExternal('https://www.youtube.com/results?search_query=' + encodeURIComponent(String(q).slice(0, 200))));
// Automated tests feed in a fake microphone, which needs no system permission.
const fakeMic = app.commandLine.hasSwitch('use-fake-device-for-media-stream');
ipcMain.handle('mic:ask', async () => (process.platform === 'darwin' && !fakeMic ? systemPreferences.askForMediaAccess('microphone') : true));
ipcMain.handle('mic:settings', () => process.platform === 'darwin'
  ? shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone')
  : process.platform === 'win32' ? shell.openExternal('ms-settings:privacy-microphone') : undefined);

function createWindow() {
  const win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 900, minHeight: 640, backgroundColor: '#f8f2e8', title: 'LibreGuitar',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (process.env.LIBREGUITAR_DEV_URL) win.loadURL(process.env.LIBREGUITAR_DEV_URL);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

if (process.env.LIBREGUITAR_DATA) app.setPath('userData', process.env.LIBREGUITAR_DATA);

app.whenReady().then(() => {
  // The only permission this app ever needs is the microphone.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb, details) =>
    cb(permission === 'media' && !(details.mediaTypes ?? []).includes('video')));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');
  fs.mkdirSync(songsDir(), { recursive: true });
  let timer;
  try {
    fs.watch(songsDir(), () => { clearTimeout(timer); timer = setTimeout(() => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('songs:changed')), 250); });
  } catch { /* the app still works, new files just appear after a restart */ }
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
