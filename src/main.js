const { app, BrowserWindow, ipcMain, dialog, screen } = require('electron');
const fs = require('fs');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 560,
    backgroundColor: '#1f1f1e',
    frame: false,
    title: 'SecretHub AI',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('win:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('win:maximize', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w) w.isMaximized() ? w.unmaximize() : w.maximize();
});
ipcMain.on('win:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());

ipcMain.handle('folder:pick', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true }).slice(0, 200).map((d) => ({
      name: d.name, dir: d.isDirectory(),
    }));
  } catch {}
  return { dir, entries };
});

// Cursor do Control: janela transparente por cima de tudo, mouse com nome
let controlWin = null;
ipcMain.on('control:cursor', (e, pos) => {
  if (!controlWin) {
    const { width, height } = screen.getPrimaryDisplay().bounds;
    controlWin = new BrowserWindow({
      width, height, x: 0, y: 0, frame: false, transparent: true, alwaysOnTop: true,
      skipTaskbar: true, focusable: false, resizable: false, hasShadow: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false },
    });
    controlWin.setIgnoreMouseEvents(true);
    controlWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><body style="margin:0;overflow:hidden">
      <div id="c" style="position:absolute;left:0;top:0;transition:transform 1.1s cubic-bezier(.2,.8,.25,1);will-change:transform">
        <svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 9-7 1.5L9.5 20z" fill="#7c3aed" stroke="#fff" stroke-width="1.6"/></svg>
        <span style="position:absolute;left:20px;top:18px;background:#7c3aed;color:#fff;font:600 12px system-ui;
          padding:3px 9px;border-radius:99px;white-space:nowrap">Control</span>
      </div>
      <div id="msg" style="position:absolute;left:50%;bottom:48px;transform:translateX(-50%);max-width:70%;
        background:rgba(20,20,22,.88);color:#fff;font:500 17px system-ui;padding:14px 20px;border-radius:18px;
        backdrop-filter:blur(14px);display:none"></div>
      <script>
        window.moveCursor = (x, y) => {
          document.getElementById('c').style.transform = 'translate(' + x + 'px,' + y + 'px)';
        };
        window.showMsg = (text, size) => {
          const m = document.getElementById('msg');
          m.textContent = text; m.style.fontSize = size + 'px'; m.style.display = 'block';
        };
      <\/script></body>`));
  }
  controlWin.showInactive();
  const { width, height } = screen.getPrimaryDisplay().bounds;
  const x = Math.round((pos?.x ?? 0.5) * width);
  const y = Math.round((pos?.y ?? 0.5) * height);
  controlWin.webContents.executeJavaScript(`window.moveCursor && window.moveCursor(${x}, ${y})`).catch(() => {});
  if (pos?.msg) {
    const size = pos.size || 17;
    controlWin.webContents.executeJavaScript(
      `window.showMsg && window.showMsg(${JSON.stringify(pos.msg)}, ${size})`).catch(() => {});
  }
});
ipcMain.on('control:hide', () => { controlWin?.hide(); });
