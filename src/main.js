const { app, BrowserWindow, ipcMain, dialog, screen, shell, Tray, Menu, nativeImage } = require('electron');
let tray = null; let mainWin = null; let quitting = false;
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
  mainWin = win;
  win.loadFile(path.join(__dirname, 'index.html'));
  // fechar esconde para a bandeja: continua em segundo plano (presença contando horas)
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

app.setAppUserModelId('com.secrethub.ai');
// instância única: reabrir pelo atalho com o app na bandeja só traz a janela de volta
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
    }
  });
}
app.whenReady().then(() => {
  createWindow();
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'logo.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('SecretHub AI');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir SecretHub AI', click: () => { mainWin?.show(); mainWin?.focus(); } },
      { label: 'Sair', click: () => { quitting = true; app.quit(); } },
    ]));
    tray.on('click', () => { mainWin?.show(); mainWin?.focus(); });
  } catch {}
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => { /* fica na bandeja */ });

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('win:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('win:maximize', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w) w.isMaximized() ? w.unmaximize() : w.maximize();
});
ipcMain.on('win:close', () => {
  // X esconde para a bandeja, continua em segundo plano
  mainWin?.hide();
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
let controlHideTimer = null;
ipcMain.on('control:cursor', (e, pos) => {
  clearTimeout(controlHideTimer);
  controlHideTimer = setTimeout(() => controlWin?.hide(), 4000);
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
        window.__t0=Date.now();
        setInterval(()=>{const s=Math.floor((Date.now()-window.__t0)/1000);
          document.getElementById('timer').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');},500);
        document.getElementById('mic').onclick=()=>window.secrethub.micOff();
      <\/script></body>`));
  }
  micWin.webContents.executeJavaScript('window.__t0=Date.now()').catch(() => {});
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
  const running = await new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false);
    exec('tasklist', (err, stdout) => {
      if (err) return resolve(false);
      const out = stdout.toLowerCase();
      resolve(tool === 'blender' ? out.includes('blender.exe')
        : out.includes('robloxstudio'));
    });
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

ipcMain.handle('update:download', async (_e, url) => {
  try {
    if (!/^https:\/\/github\.com\/ssj4bgohan\/SecretHub-AI\/releases\/download\//.test(url || ''))
      return { ok: false, error: 'link de atualização inválido' };
    const fs = require('fs');
    const path = require('path');
    const { shell } = require('electron');
    const dest = path.join(app.getPath('downloads'), 'SecretHubAI-' + Date.now() + '.exe');
    const res = await fetch(url);
    if (!res.ok) return { ok: false, error: 'download ' + res.status };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1000000) return { ok: false, error: 'arquivo incompleto' };
    fs.writeFileSync(dest, buf);
    // abre a versão nova só depois que esta sair, senão a trava de instância única fecha a nova
    const { spawn } = require('child_process');
    spawn('cmd.exe', ['/c', 'timeout /t 2 /nobreak >nul & start "" "' + dest + '"'],
      { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    quitting = true;
    setTimeout(() => { app.quit(); process.exit(0); }, 300);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('screen:capture', async () => {
  const { desktopCapturer, screen } = require('electron');
  const { width, height } = screen.getPrimaryDisplay().size;
  const sources = await desktopCapturer.getSources({
    types: ['screen'], thumbnailSize: { width: Math.min(width, 1600), height: Math.round(height * Math.min(width, 1600) / width) },
  });
  if (!sources.length) return null;
  return sources[0].thumbnail.toPNG().toString('base64');
});
ipcMain.handle('mouse:click', async (_e, x, y) => {
  const { screen } = require('electron');
  const { width, height } = screen.getPrimaryDisplay().size;
  const px = Math.round(x * width), py = Math.round(y * height);
  const { exec } = require('child_process');
  const ps = `Add-Type -AssemblyName System.Windows.Forms; ` +
    `[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${px},${py}); ` +
    `Start-Sleep -Milliseconds 250; ` +
    `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(int f,int x,int y,int d,int e);' -Name M -Namespace W; ` +
    `[W.M]::mouse_event(2,0,0,0,0); [W.M]::mouse_event(4,0,0,0,0)`;
  return new Promise((resolve) => {
    exec(`powershell -NoProfile -Command "${ps}"`, (err) => resolve({ ok: !err }));
  });
});


ipcMain.handle('input:action', async (_e, action) => {
  const { exec } = require('child_process');
  const { screen } = require('electron');
  const { width, height } = screen.getPrimaryDisplay().size;
  const esc = (s) => String(s || '').replace(/'/g, "''").replace(/[+^%~(){}]/g, '{$&}');
  let ps = "Add-Type -AssemblyName System.Windows.Forms; ";
  if (action.type === 'click' || action.type === 'doubleclick') {
    const px = Math.round(action.x * width), py = Math.round(action.y * height);
    ps += `[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${px},${py}); Start-Sleep -Milliseconds 250; ` +
      `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(int f,int x,int y,int d,int e);' -Name M -Namespace W; ` +
      `[W.M]::mouse_event(2,0,0,0,0); [W.M]::mouse_event(4,0,0,0,0)` +
      (action.type === 'doubleclick' ? `; Start-Sleep -Milliseconds 120; [W.M]::mouse_event(2,0,0,0,0); [W.M]::mouse_event(4,0,0,0,0)` : '');
  } else if (action.type === 'type') {
    ps += `[System.Windows.Forms.SendKeys]::SendWait('${esc(action.text)}')`;
  } else if (action.type === 'key') {
    const map = { ENTER:'{ENTER}', TAB:'{TAB}', ESC:'{ESC}', BACKSPACE:'{BACKSPACE}', DELETE:'{DELETE}',
      UP:'{UP}', DOWN:'{DOWN}', LEFT:'{LEFT}', RIGHT:'{RIGHT}', 'CTRL+C':'^c', 'CTRL+V':'^v',
      'CTRL+A':'^a', 'CTRL+S':'^s', 'ALT+TAB':'%{TAB}', WIN:'^{ESC}' };
    ps += `[System.Windows.Forms.SendKeys]::SendWait('${map[action.key] || '{ENTER}'}')`;
  } else if (action.type === 'scroll') {
    const d = action.dir === 'up' ? 600 : -600;
    ps += `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(int f,int x,int y,int d,int e);' -Name M -Namespace W; [W.M]::mouse_event(2048,0,0,${d},0)`;
  } else return { ok: false };
  return new Promise((resolve) => {
    exec(`powershell -NoProfile -Command "${ps.replace(/"/g, '\"')}"`, (err) => resolve({ ok: !err }));
  });
});

// ===== Cliente MCP real (Roblox Studio via stdio) =====
let mcpProc = null, mcpId = 0;
const mcpPending = new Map();
function mcpSend(method, params) {
  return new Promise((resolve, reject) => {
    if (!mcpProc) return reject(new Error('MCP não conectado'));
    const id = ++mcpId;
    mcpPending.set(id, { resolve, reject });
    mcpProc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    setTimeout(() => { if (mcpPending.delete(id)) reject(new Error('MCP timeout')); }, 60000);
  });
}
ipcMain.handle('mcp:connect', async () => {
  try {
    if (mcpProc) return { ok: true };
    const { spawn } = require('child_process');
    const bat = require('path').join(process.env.LOCALAPPDATA || '', 'Roblox', 'mcp.bat');
    mcpProc = spawn('cmd.exe', ['/c', bat], { stdio: ['pipe', 'pipe', 'pipe'] });
    let buf = '';
    mcpProc.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          const p = mcpPending.get(msg.id);
          if (p) { mcpPending.delete(msg.id); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); }
        } catch {}
      }
    });
    mcpProc.on('exit', () => { mcpProc = null; });
    await mcpSend('initialize', { protocolVersion: '2024-11-05', capabilities: {},
      clientInfo: { name: 'SecretHubAI', version: '0.2.4' } });
    mcpProc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return { ok: true };
  } catch (e) { mcpProc = null; return { ok: false, error: e.message }; }
});
ipcMain.handle('mcp:call', async (_e, tool, args) => {
  try {
    const result = await mcpSend('tools/call', { name: tool, arguments: args || {} });
    const text = (result?.content || []).map((c) => c.text || '').join('\n');
    return { ok: !result?.isError, text, raw: result };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('folder:write', async (_e, dir, rel, content) => {
  try {
    const fs = require('fs'); const path = require('path');
    const dest = path.resolve(dir, rel);
    if (!dest.startsWith(path.resolve(dir) + path.sep)) return { ok: false, error: 'caminho fora da pasta' };
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, 'utf8');
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('open:url', async (_e, url) => {
  const { shell } = require('electron');
  if (!/^https:\/\//.test(url || '')) return { ok: false };
  await shell.openExternal(url);
  return { ok: true };
});

ipcMain.handle('blender:exec', async (_e, code) => {
  return new Promise((resolve) => {
    const net = require('net');
    const sock = net.connect(9876, '127.0.0.1');
    let buf = '';
    const done = (r) => { try { sock.destroy(); } catch {} resolve(r); };
    sock.setTimeout(30000, () => done({ ok: false, error: 'Blender não respondeu' }));
    sock.on('error', (e) => done({ ok: false, error: e.message }));
    sock.on('connect', () => sock.write(JSON.stringify(
      { type: 'execute_code', params: { code } })));
    sock.on('data', (d) => { buf += d.toString();
      try { const r = JSON.parse(buf); done({ ok: r.status === 'success', text: JSON.stringify(r) }); } catch {} });
  });
});
ipcMain.handle('open:app', async (_e, name) => {
  const { exec } = require('child_process');
  const apps = {
    discord: 'start "" "%LOCALAPPDATA%\\Discord\\Update.exe" --processStart Discord.exe',
    spotify: 'start spotify:', chrome: 'start chrome', roblox: 'start roblox:',
    studio: 'start "" "%LOCALAPPDATA%\\Roblox\\Versions\\RobloxStudioLauncherBeta.exe"',
    blender: 'start blender', vscode: 'start code', explorador: 'start explorer',
    bloco: 'start notepad', calculadora: 'start calc',
  };
  const cmd = apps[name] || ('start "" "' + String(name).replace(/"/g, '') + '"');
  return new Promise((resolve) => exec(cmd, { shell: 'cmd.exe' },
    (err) => resolve({ ok: !err, error: err?.message })));
});
