const { app, BrowserWindow, ipcMain, dialog, screen, shell } = require('electron');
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
    icon: path.join(__dirname, 'assets', 'logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.setAppUserModelId('com.secrethub.ai');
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
ipcMain.on('win:close', () => {
  // X fecha tudo de verdade: app, cursor do Control e mic flutuante
  BrowserWindow.getAllWindows().forEach((w) => w.destroy());
  app.quit();
  setTimeout(() => process.exit(0), 300);
});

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
        <svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 9-7 1.5L9.5 20z" fill="#1c1c1e" stroke="#fff" stroke-width="1.6"/></svg>
        <span style="position:absolute;left:20px;top:18px;background:#1c1c1e;color:#fff;font:600 12px system-ui;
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

// Mic flutuante do Control: clicar desativa e some
let micWin = null;
ipcMain.on('control:mic', (e, on) => {
  if (!on) { micWin?.hide(); return; }
  if (!micWin) {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    micWin = new BrowserWindow({
      width: 248, height: 70, x: Math.round(width / 2 - 124), y: height - 96,
      frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true,
      resizable: false, hasShadow: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false,
        preload: path.join(__dirname, 'preload.js') },
    });
    micWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html>
      <body style="margin:0;font-family:system-ui;overflow:hidden">
      <button id="mic" title="Clique para desativar o Control" style="width:236px;height:58px;border-radius:99px;
        border:.5px solid rgba(255,255,255,.22);background:rgba(24,24,26,.78);backdrop-filter:blur(22px) saturate(170%);
        box-shadow:0 18px 44px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.14);color:#fff;cursor:pointer;
        display:flex;align-items:center;gap:12px;padding:0 18px;font-size:13.5px;font-weight:600;text-align:left">
        <span class="wave"><i></i><i></i><i></i><i></i><i></i></span>
        <span style="flex:1">Control ativo<small style="display:block;font-weight:500;color:#a7a7a1;font-size:11.5px">Ouvindo você · clique para parar</small></span>
        <span id="timer" style="color:#a7a7a1;font-size:12px;font-variant-numeric:tabular-nums">0:00</span>
      </button>
      <style>
        .wave{display:flex;align-items:center;gap:3px;height:22px}
        .wave i{width:3.5px;border-radius:99px;background:#fff;animation:w 1.1s ease-in-out infinite}
        .wave i:nth-child(1){height:9px}.wave i:nth-child(2){height:17px;animation-delay:.12s}
        .wave i:nth-child(3){height:22px;animation-delay:.24s}.wave i:nth-child(4){height:14px;animation-delay:.36s}
        .wave i:nth-child(5){height:8px;animation-delay:.48s}
        @keyframes w{0%,100%{transform:scaleY(.45);opacity:.55}50%{transform:scaleY(1);opacity:1}}
      </style>
      <script>
        const t0=Date.now();
        setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);
          document.getElementById('timer').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');},500);
        document.getElementById('mic').onclick=()=>window.secrethub.micOff();
      <\/script></body>`));
  }
  micWin.showInactive();
});
ipcMain.on('control:mic-off', (e) => {
  micWin?.hide();
  BrowserWindow.getAllWindows().forEach((w) => {
    if (w !== micWin) w.webContents.send('control:mic-off');
  });
});

ipcMain.handle('file:pick', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Arquivos', extensions: ['png','jpg','jpeg','gif','webp','pdf','txt','md','json','js','ts','lua','py','zip'] },
              { name: 'Todos', extensions: ['*'] }] });
  if (r.canceled) return [];
  return r.filePaths.map((f) => {
    const name = f.split(/[\\/]/).pop();
    let preview = null;
    try {
      if (/\.(png|jpe?g|gif|webp)$/i.test(name) && fs.statSync(f).size < 5 * 1024 * 1024) {
        const ext = name.split('.').pop().toLowerCase().replace('jpg', 'jpeg');
        preview = 'data:image/' + ext + ';base64,' + fs.readFileSync(f).toString('base64');
      }
    } catch {}
    return { name, preview };
  });
});

// ===== Login Discord + key pessoal + Rich Presence =====
const DISCORD_CLIENT_ID = '1582247634259808276';
const LICENSE_API = 'https://secrethub-bot.onrender.com';
const statePath = () => path.join(app.getPath('userData'), 'state.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return {}; } };
const writeState = (st) => { try { fs.writeFileSync(statePath(), JSON.stringify(st)); } catch {} };

ipcMain.handle('auth:state', () => {
  const st = readState();
  return { discord: st.discord || null, activation: st.activation || null };
});
ipcMain.handle('auth:login', async () => {
  const http = require('http');
  const redirect = 'http://127.0.0.1:53682/callback';
  const url = 'https://discord.com/oauth2/authorize?client_id=' + DISCORD_CLIENT_ID +
    '&response_type=token&scope=identify&redirect_uri=' + encodeURIComponent(redirect);
  const token = await new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      if (req.url.startsWith('/callback')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<body style="background:#171716;color:#ececec;font-family:sans-serif;text-align:center;padding-top:18vh">' +
          '<h2>SecretHub AI</h2><p>Login recebido. Pode fechar esta aba e voltar pro app.</p>' +
          '<script>const t=new URLSearchParams(location.hash.slice(1)).get("access_token");' +
          'fetch("/token?t="+encodeURIComponent(t||"")).then(()=>setTimeout(()=>window.close(),600))<\/script></body>');
      } else if (req.url.startsWith('/token')) {
        const tk = new URL(req.url, 'http://x').searchParams.get('t');
        res.writeHead(200); res.end('ok');
        srv.close(); resolve(tk || null);
      } else { res.writeHead(404); res.end(); }
    });
    srv.on('error', () => resolve(null));
    srv.listen(53682, '127.0.0.1', () => shell.openExternal(url));
    setTimeout(() => { try { srv.close(); } catch {} resolve(null); }, 5 * 60 * 1000);
  });
  if (!token) return { ok: false, error: 'Login cancelado ou demorou demais.' };
  try {
    const r = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + token } });
    const me = await r.json();
    if (!me.id) return { ok: false, error: 'Discord não devolveu sua conta.' };
    const st = readState();
    st.discord = { id: me.id, username: me.username,
      avatar: me.avatar ? 'https://cdn.discordapp.com/avatars/' + me.id + '/' + me.avatar + '.png?size=128' : null };
    writeState(st);
    return { ok: true, discord: st.discord };
  } catch { return { ok: false, error: 'Sem conexão com o Discord.' }; }
});
ipcMain.handle('auth:activate', async (_e, key) => {
  const st = readState();
  if (!st.discord) return { ok: false, error: 'Entra com o Discord primeiro.' };
  try {
    const r = await fetch(LICENSE_API + '/api/activate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, discordId: st.discord.id }),
    });
    const data = await r.json().catch(() => ({}));
    if (!data.ok) return { ok: false, error: data.error || 'Key recusada.' };
    st.activation = { id: st.discord.id, username: data.username || st.discord.username,
      avatar: data.avatar || st.discord.avatar, expiresAt: data.expiresAt || null, tags: data.tags || [], at: Date.now() };
    writeState(st);
    return { ok: true, activation: st.activation };
  } catch { return { ok: false, error: 'Servidor fora do ar. Tenta de novo em instantes.' }; }
});
ipcMain.handle('auth:check', async () => {
  const st = readState();
  if (!st.discord || !st.activation) return { ok: false, none: true };
  if (st.activation.expiresAt && Date.now() >= st.activation.expiresAt)
    return { ok: false, expired: true };
  try {
    const r = await fetch(LICENSE_API + '/api/check', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordId: st.discord.id, expiresAt: st.activation.expiresAt }),
    });
    const data = await r.json().catch(() => ({}));
    if (data.ok && data.expiresAt) {
      st.activation.expiresAt = data.expiresAt;
      if (data.tags) st.activation.tags = data.tags;
      writeState(st);
    }
    return data;
  } catch { return { ok: true, offline: true }; }
});
ipcMain.handle('mcp:check', async (_e, tool) => {
  const { exec } = require('child_process');
  const proc = tool === 'blender' ? 'blender.exe' : 'RobloxStudioBeta.exe';
  const running = await new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false);
    exec('tasklist /FI "IMAGENAME eq ' + proc + '"', (err, stdout) =>
      resolve(!err && stdout.toLowerCase().includes(proc.toLowerCase())));
  });
  // tenta a porta MCP conhecida (Blender addon 9876)
  let portOpen = false;
  if (tool === 'blender') {
    portOpen = await new Promise((resolve) => {
      const sock = require('net').connect(9876, '127.0.0.1');
      sock.setTimeout(600);
      sock.on('connect', () => { sock.destroy(); resolve(true); });
      sock.on('error', () => resolve(false));
      sock.on('timeout', () => { sock.destroy(); resolve(false); });
    });
  }
  return { running, portOpen, connected: running || portOpen };
});
ipcMain.handle('github:open-token', () => {
  shell.openExternal('https://github.com/settings/tokens/new?description=SecretHubAI&scopes=repo');
  return { ok: true };
});
ipcMain.handle('github:connect', async (_e, token) => {
  try {
    const r = await fetch('https://api.github.com/user', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
    if (!r.ok) return { ok: false, error: 'Token recusado pelo GitHub.' };
    const user = await r.json();
    const st = readState();
    st.github = { token, login: user.login, avatar: user.avatar_url };
    writeState(st);
    return { ok: true, login: user.login, avatar: user.avatar_url };
  } catch { return { ok: false, error: 'Sem conexão com o GitHub.' }; }
});
ipcMain.handle('github:state', () => {
  const st = readState();
  return st.github ? { login: st.github.login, avatar: st.github.avatar } : null;
});
ipcMain.handle('github:repos', async () => {
  const st = readState();
  if (!st.github) return { ok: false, error: 'sem login' };
  try {
    const r = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', {
      headers: { Authorization: 'Bearer ' + st.github.token, Accept: 'application/vnd.github+json' } });
    if (!r.ok) return { ok: false, error: 'GitHub recusou (' + r.status + ').' };
    const repos = await r.json();
    return { ok: true, repos: repos.map((x) => ({ name: x.full_name, private: x.private,
      desc: x.description || '', lang: x.language || '' })) };
  } catch { return { ok: false, error: 'Sem conexão.' }; }
});
ipcMain.handle('skills:list', () => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'skills', 'index.json'), 'utf8')); }
  catch { return []; }
});
ipcMain.handle('admin:api', async (_e, action, targetId) => {
  const st = readState();
  if (!st.discord) return { ok: false, error: 'sem login' };
  try {
    const r = await fetch(LICENSE_API + '/api/admin', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordId: st.discord.id, action, targetId }),
    });
    return await r.json().catch(() => ({ ok: false }));
  } catch { return { ok: false, error: 'servidor fora do ar' }; }
});
ipcMain.handle('auth:logout', () => {
  const st = readState();
  delete st.discord; delete st.activation;
  writeState(st);
  return { ok: true };
});

// Rich Presence via socket IPC do Discord (sem dependência)
function richPresence(details) {
  const net = require('net');
  const start = Math.floor(Date.now() / 1000);
  const frame = (op, payload) => {
    const body = Buffer.from(JSON.stringify(payload));
    const head = Buffer.alloc(8);
    head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
    return Buffer.concat([head, body]);
  };
  let settled = false;
  const tryPipe = (i) => {
    if (i > 9 || settled) return;
    const pipe = process.platform === 'win32'
      ? '\\\\.\\pipe\\discord-ipc-' + i
      : path.join(process.env.XDG_RUNTIME_DIR || '/tmp', 'discord-ipc-' + i);
    const sock = net.connect(pipe);
    sock.on('error', () => { sock.destroy(); tryPipe(i + 1); });
    sock.on('connect', () => {
      settled = true;
      global.__rpcSock?.destroy();
      global.__rpcSock = sock;
      sock.write(frame(0, { v: 1, client_id: DISCORD_CLIENT_ID }));
      setTimeout(() => {
        try { sock.write(frame(1, {
          cmd: 'SET_ACTIVITY',
          args: { pid: process.pid, activity: {
            name: 'SecretHub AI', type: 0,
            details: details || 'SecretHub AI',
            state: 'Chat · Pastas · MCP · Git · Control',
            timestamps: { start },
          } },
          nonce: String(Date.now()),
        })); } catch {}
      }, 400);
    });
    sock.on('data', () => {});
  };
  tryPipe(0);
  // se o Discord abrir depois, tenta de novo
  clearTimeout(global.__rpcRetry);
  global.__rpcRetry = setTimeout(() => { if (!global.__rpcSock || global.__rpcSock.destroyed) richPresence(details); }, 20000);
}
ipcMain.on('rpc:set', (_e, details) => richPresence(details));
app.whenReady().then(() => setTimeout(() => richPresence('SecretHub AI'), 1500));

// Atalho na área de trabalho na primeira abertura
app.whenReady().then(() => {
  try {
    if (process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_FILE) {
      const desktop = app.getPath('desktop');
      shell.writeShortcutLink(path.join(desktop, 'SecretHub AI.lnk'), 'create', {
        target: process.env.PORTABLE_EXECUTABLE_FILE,
        icon: process.env.PORTABLE_EXECUTABLE_FILE,
        description: 'SecretHub AI',
      });
    }
  } catch {}
});
