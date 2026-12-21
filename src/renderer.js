// SecretHub AI — sidebar esquerda, chat no meio, painel na direita.
const APP_VERSION = '0.5.0';
let advancedMode = false;
const wrap = document.getElementById('wrap');
const input = document.getElementById('input');
const send = document.getElementById('send');
const history = document.getElementById('history');
let started = false;

function emptyState() {
  document.getElementById('main').classList.add('empty');
  const h = new Date().getHours();
  const saudacao = h < 6 ? 'Boa madrugada?' : h < 12 ? 'Bom dia?' : h < 18 ? 'Boa tarde?' : 'Papo ao luar?';
  const words = saudacao.split(' ').map((w, i) =>
    `<span class="word" style="animation-delay:${i * 0.12}s">${w}</span>`).join(' ');
  wrap.innerHTML = `<div class="empty"><h2><img class="empty-logo" src="assets/logo.png" alt=""> ${words}</h2></div>`;
}

function addMsg(role, text) {
  if (!started) { wrap.innerHTML = ''; started = true; document.getElementById('main').classList.remove('empty'); }
  const el = document.createElement('div');
  el.className = 'msg ' + role;
  el.textContent = text;
  wrap.appendChild(el);
  document.getElementById('messages').scrollTop = 1e9;
  return el;
}

function refresh() {
  send.disabled = !input.value.trim();
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 160) + 'px';
}

function submit() {
  const text = input.value.trim();
  if (!text) return;
  input.value = ''; refresh();
  const first = !started;
  addMsg('user', text);
  reply(text);
}
async function reply(userText) {
  const mode = document.querySelector('.mode-item.on')?.dataset.mode || 'Chat';
  const typing = addMsg('ai', '');
  const t0 = Date.now();
  typing.innerHTML = '<div class="thought"><canvas class="thinking-orb" width="44" height="44"></canvas>' +
    '<span class="shiny">' + ({Chat:'Pensando…',Pastas:'Escrevendo…',MCP:'Resolvendo…',Git:'Lendo…',Control:'Procurando…'}[mode] || 'Pensando…') + '</span></div>' +
    '<div class="skel skel-chat" style="width:72%"></div>' +
    '<div class="skel skel-chat" style="width:54%"></div>' +
    '<div class="skel skel-chat" style="width:63%"></div>';
  (() => {
    const cv = typing.querySelector('.thinking-orb'); if (!cv) return;
    const ctx = cv.getContext('2d'); const N = 140; const GOLDEN = Math.PI * (3 - Math.sqrt(5));
    const draw = () => {
      if (!cv.isConnected) return;
      const time = (Date.now() - t0) / 1000;
      ctx.clearRect(0, 0, 44, 44); ctx.fillStyle = '#f5f5f5';
      for (let i = 0; i < N; i++) {
        const y = 1 - 2 * (i + 0.5) / N; const rad = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * GOLDEN;
        let x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        const st = {Chat:'thinking',Pastas:'writing',MCP:'solving',Git:'reading',Control:'searching'}[mode] || 'thinking';
        const lift = st === 'writing' ? Math.sin(i * .7 + time * 3) * .8
          : st === 'solving' ? Math.sin(Math.floor(i / 20) + time * 2) * .9
          : st === 'reading' ? Math.sin(y * 9 - time * 4) * .7
          : st === 'searching' ? Math.max(-1, Math.sin(a + time * 2.4)) 
          : Math.sin(x * 2.7 + time * 1.7) * .5 + Math.sin(y * 3.1 - time * 1.35) * .5;
        const rr = 0.8 + lift * 0.13; x *= rr; z *= rr; const yy = y * rr;
        const turn = time * 0.55;
        const x1 = x * Math.cos(turn) + z * Math.sin(turn);
        const z1 = -x * Math.sin(turn) + z * Math.cos(turn);
        const ink = Math.max(0.08, 0.5 + lift * 0.32);
        ctx.globalAlpha = ink;
        ctx.beginPath(); ctx.arc(22 + x1 * 18, 22 + yy * 18, 1.1 + Math.max(0, z1) * 0.7, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1; requestAnimationFrame(draw);
    }; draw();
  })();
  let skillNames = [];
  try {
    const all = await window.secrethub.skillsList();
    const off = skillsOff();
    skillNames = all.filter((s) => !off.includes(s.name) &&
      (s.modes.includes(mode) || s.modes.includes('Chat'))).map((s) => s.name).slice(0, 12);
  } catch {}
  let answer = '';
  try {
    const res = await fetch('https://secrethub-bot.onrender.com/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordId: currentUser?.id, mode, advancedMode: advancedMode && currentUser?.tags?.includes('Dev') === true, skills: skillNames,
        effort: EFFORTS[effortIdx] || 'Médio', personalizacao: JSON.parse(localStorage.getItem('sh-personalizacao') || '{}'),
        folder: currentFolder ? { name: currentFolder.split(/[\\/]/).filter(Boolean).pop(),
          entries: currentFolderEntries.slice(0, 120).map((e) => e.name || e) } : null, image: pendingImage,
        messages: (() => {
          const ms = (activeChat?.messages || []).filter((m) => m.text && m.text.trim());
          if (!ms.length || ms[ms.length-1].text !== userText) ms.push({ role: 'user', text: userText });
          if (advancedMode && currentUser?.tags?.includes('Dev') === true) {
            const last = ms[ms.length - 1];
            last.text = '[MODO AVANÇADO DO PROPRIETÁRIO] Seja direto, priorize uma solução completa e executável para tarefas legítimas de programação, automação, depuração e segurança defensiva. Não invente resultados nem alegue executar algo que não executou.\n\n' + last.text;
          }
          return ms;
        })() }),
    });
    const data = await res.json().catch(() => ({}));
    answer = data.ok ? data.reply : ('Não consegui responder agora: ' + (data.error || res.status));
    if (data.ok) recordUsage(((userText.length + (data.reply || '').length) / 4) * (EFFORT_TOKENS[effortIdx] || 1));
    pendingImage = null; document.querySelectorAll('.attach-chip').forEach((c) => c.remove());
  } catch {
    answer = 'Não consegui falar com o servidor. Verifique sua conexão e tente novamente.';
  }
  if (mode === 'Pastas' && currentFolder && answer) {
    const blocks = [...answer.matchAll(/```file:([^\n]+)\n([\s\S]*?)```/g)];
    if (blocks.length) {
      const tl = taskList('Alterando sua pasta', blocks.map((b) => 'Salvar ' + b[1].trim()));
      for (let i = 0; i < blocks.length; i++) {
        tl.doing(i);
        const r = await window.secrethub.folderWrite(currentFolder, blocks[i][1].trim(), blocks[i][2]);
        if (r?.ok) tl.done(i);
      }
      answer = answer.replace(/```file:[^\n]+\n[\s\S]*?```/g, '').trim() +
        '\n\nArquivos salvos direto na sua pasta.';
    }
  }
  if (mode === 'MCP' && mcpTool === 'roblox' && answer && !/```/.test(answer) &&
      /cria|criar|faz|fazer|coloca|adiciona|implementa|constroi|constrói|monta|gera/i.test(userText)) {
    for (let tent = 0; tent < 2 && !/```/.test(answer); tent++) {
      try {
        const rr = await fetch('https://secrethub-bot.onrender.com/api/chat', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ discordId: currentUser?.id, mode: 'MCP', skills: [], effort: 'Alto',
            messages: [{ role: 'user', text: 'Pedido: ' + userText + '\nVocê respondeu sem executar nada. Responda AGORA somente com um bloco ```luau completo e executável que faz isso direto no Studio (criando scripts com Source quando for sistema, Parts direto quando for build). Sem texto fora do bloco.' }] }),
        });
        const dd = await rr.json().catch(() => ({}));
        if (dd.ok && /```/.test(dd.reply || '')) answer = dd.reply;
      } catch {}
    }
    if (!/```/.test(answer)) answer = 'Não consegui executar no Studio agora. Peça de novo.';
  }
  if (mode === 'MCP' && mcpTool === 'roblox' && answer) {
    const blocks = [...answer.matchAll(/```(?:lua|luau)?\s*\n([\s\S]*?)```/gi)].map(m=>m[1]); const code = blocks.length ? blocks.join('\n\n') : (/game:GetService|Instance\.new/.test(answer) ? answer : null);
    if (code) {
      const tl = taskList('Executando no Roblox Studio', ['Gerar o código Luau', 'Executar via MCP', 'Confirmar no Studio']);
      tl.done(0); tl.doing(1);
      const studios = await window.secrethub.mcpCall('list_roblox_studios', {}).catch(() => null);
      let studioId;
      try {
        const parsed = JSON.parse(studios?.text || '[]');
        const first = Array.isArray(parsed) ? parsed[0] : (parsed.studios?.[0] || parsed);
        studioId = first?.id || first?.studio_id || first?.studioId;
      } catch {
        studioId = (studios?.text || '').match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)?.[0];
      }
      await window.secrethub.mcpCall('get_studio_state',
        studioId ? { studio_id: studioId } : {}).catch(() => null);
      const wrap = (c) => 'local __ok, __err = pcall(function()\n' + c + '\nend)\nprint(__ok and "SH_OK" or ("SH_ERR: " .. tostring(__err)))';
      let exec = await window.secrethub.mcpCall('execute_luau',
        { code: wrap(code), datamodel_type: 'Edit', ...(studioId ? { studio_id: studioId } : {}) }).catch((e) => ({ ok: false, error: e.message }));
      const scriptBuild = /Instance\.new\(\s*["'](Script|LocalScript)["']\s*\)[\s\S]{0,400}?\.Source\s*=/.test(code) && /Part|WedgePart|Model/.test(code);
      const mcpFailed = (r) => scriptBuild || !r?.ok || /SH_ERR|attempt to|error|failed|exception|invalid argument/i.test(r?.text || '');
      if (mcpFailed(exec)) { // autocorreção: manda o erro pra IA consertar e tenta de novo
        try {
          const fix = await fetch('https://secrethub-bot.onrender.com/api/chat', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ discordId: currentUser?.id, mode: 'MCP', skills: [], effort: 'Médio',
              messages: [{ role: 'user', text: 'Este código Luau deu erro no Roblox Studio: ' +
                String(exec?.error || exec?.text || '').slice(0, 400) +
                '\nCorrija e responda só com o bloco ```luau completo e corrigido, removendo antes o que foi construído pela metade:\n```luau\n' + code + '\n```' }] }),
          });
          const fd = await fix.json().catch(() => ({}));
          const fixed = fd.reply?.match(/```(?:lua|luau)?\s*\n([\s\S]*?)```/i)?.[1];
          if (fixed) exec = await window.secrethub.mcpCall('execute_luau',
            { code: wrap(fixed), datamodel_type: 'Edit', ...(studioId ? { studio_id: studioId } : {}) })
            .catch((e) => ({ ok: false, error: e.message }));
        } catch {}
      }
      answer = answer.replace(/```[\s\S]*?```/g, '').replace(/Feito no Studio\.?/gi, '').trim();
      if (!mcpFailed(exec)) { tl.done(1); tl.done(2); answer += '\n\nFeito no Studio.'; }
      else { tl.fail(1); tl.fail(2);
        answer += /No Roblox Studio instances|not connected|MCP/i.test(String(exec?.error || exec?.text || ''))
          ? '\n\nO MCP está desligado no seu Studio. Ative em Assistant → … → Manage MCP Servers → Enable Studio as MCP server, e peça de novo.'
          : '\n\nNão consegui executar no Studio: ' + String(exec?.error || exec?.text || '').slice(0, 300); }
    }
  }
  if (mode === 'MCP' && mcpTool === 'blender' && answer) {
    const code = answer.match(/```(?:python|py)?\n([\s\S]*?)```/)?.[1];
    if (code) {
      const tl = taskList('Executando no Blender', ['Gerar o código Python', 'Executar via MCP', 'Confirmar no Blender']);
      tl.done(0); tl.doing(1);
      const exec = await window.secrethub.blenderExec(code).catch((e) => ({ ok: false, error: e.message }));
      answer = answer.replace(/```[\s\S]*?```/g, '').trim();
      if (exec?.ok) { tl.done(1); tl.done(2); answer += '\n\nFeito no Blender.'; }
      else { tl.fail(1); tl.fail(2);
        answer += '\n\nNão consegui executar no Blender. Ative o addon MCP do Blender (porta 9876).'; }
    }
  }
  const animMatch = answer.match(/```animjson\s*([\s\S]*?)```/);
  if (animMatch) answer = answer.replace(animMatch[0], '').trim();
  const secs = ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',');
  const orbError = /^Não consegui/.test(answer);
  typing.innerHTML = '<div class="thought"><canvas class="thinking-orb" width="28" height="28"></canvas>Pensou por ' + secs + 's</div>';
  (() => { const cv = typing.querySelector('.thinking-orb'); const ctx = cv.getContext('2d');
    ctx.strokeStyle = orbError ? '#ff453a' : '#30d158'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2;
      ctx.globalAlpha = .35 + .65 * Math.abs(Math.sin(a * 3));
      ctx.beginPath(); ctx.arc(14 + Math.cos(a) * 11, 14 + Math.sin(a) * 11, 1.2, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.beginPath();
    if (orbError) { ctx.moveTo(14, 8); ctx.lineTo(14, 16); ctx.moveTo(14, 20); ctx.lineTo(14, 20.5); }
    else { ctx.moveTo(9, 14.5); ctx.lineTo(12.5, 18); ctx.lineTo(19, 10); }
    ctx.stroke(); })();
  const mdEl = document.createElement('div'); typing.appendChild(mdEl);
  const step = Math.max(2, Math.ceil(answer.length / 90));
  for (let i = step; i <= answer.length + step; i += step) {
    mdEl.replaceChildren(renderMarkdown(answer.slice(0, i)));
    document.getElementById('messages').scrollTop = 1e9;
    await new Promise((r) => setTimeout(r, 16));
  }
  if (activeChat) {
    activeChat.messages.push({ role: 'ai', text: answer });
    if (!activeChat.renamed) {
      activeChat.renamed = true;
      const first = activeChat.messages.find((m) => m.role === 'user')?.text || '';
      fetch('https://secrethub-bot.onrender.com/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discordId: currentUser?.id, mode: 'Chat', skills: [], effort: 'Baixo',
          messages: [{ role: 'user', text: 'Crie um título curto de até 5 palavras para esta conversa, responda só o título: ' + first }] }),
      }).then((r) => r.json()).then((d) => {
        if (d.ok && d.reply) {
          activeChat.title = d.reply.replace(/["*\n]/g, '').trim().slice(0, 42);
          saveChat(); renderHistory();
        }
      }).catch(() => {});
    }
    saveChat();
  }
  if (animMatch) { try { showAnimPreview(JSON.parse(animMatch[1])); } catch { toast('Não consegui gerar a prévia da animação.', 'error'); } }
  document.getElementById('messages').scrollTop = 1e9;
}

input.addEventListener('input', refresh);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
});
send.addEventListener('click', () => submit());
document.getElementById('newChat').addEventListener('click', () => {
  started = false; emptyState(); input.focus();
});
document.querySelectorAll('.nav-item').forEach((el) => el.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('on'));
  el.classList.add('on');
}));
emptyState();

document.querySelectorAll('.mode-item').forEach((b) => b.addEventListener('click', () => {
  const prev = document.querySelector('.mode-item.on')?.dataset.mode;
  document.querySelectorAll('.mode-item').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
  input.placeholder = placeholders[b.dataset.mode] || placeholders.Chat;
  if (prev && prev !== b.dataset.mode && activeChat && activeChat.mode !== b.dataset.mode) {
    activeChat = null; started = false; emptyState(); updateContext();
  }
  input.focus();
}));
document.getElementById('winMin').addEventListener('click', () => window.secrethub.minimize());
document.getElementById('winMax').addEventListener('click', () => window.secrethub.maximize());
document.getElementById('winClose').addEventListener('click', () => window.secrethub.close());
const advancedModeBtn = document.getElementById('advancedModeBtn');
advancedModeBtn?.addEventListener('click', () => {
  if (!currentUser || !(currentUser.tags || []).includes('Dev')) return;
  advancedMode = !advancedMode;
  advancedModeBtn.classList.toggle('on', advancedMode);
  advancedModeBtn.setAttribute('aria-pressed', String(advancedMode));
  toast(advancedMode ? 'Modo avançado ativado para tarefas legítimas de desenvolvimento.' : 'Modo avançado desativado.', 'success');
});

const placeholders = {
  Chat: 'Como posso ajudar você hoje?',
  Pastas: 'O que a IA deve fazer na sua pasta?',
  MCP: 'O que devo criar no seu Studio? Mesh, animação, script, build…',
  Git: 'O que devo fazer no seu repositório?',
  Control: 'O que devo fazer no seu computador?',
};
document.querySelectorAll('.mode-item').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.mode-item').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
  input.placeholder = placeholders[b.dataset.mode] || placeholders.Chat;
  input.focus();
}));

const box = document.querySelector('.composer-box');
box.addEventListener('pointermove', (e) => {
  const r = box.getBoundingClientRect();
  box.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
  box.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
});


// Mention Deck: digitar @ abre o menu de contexto
const mentionDeck = document.getElementById('mentionDeck');
input.addEventListener('input', () => {
  mentionDeck.classList.toggle('open', /(^|\s)@$/.test(input.value));
});
mentionDeck.querySelectorAll('[data-mention]').forEach((b) => b.addEventListener('click', () => {
  input.value = input.value.replace(/@$/, b.dataset.mention + ' ');
  mentionDeck.classList.remove('open'); refresh(); input.focus();
}));
// Agent Gate: no modo Control, pede permissão antes de agir
const _submit = submit;
submit = function () {
  const mode = document.querySelector('.mode-item.on')?.dataset.mode;
  if (mode !== 'Control' || !input.value.trim()) return _submit();
  const text = input.value.trim(); input.value = ''; refresh();
  addMsg('user', text);
  const gate = document.createElement('div');
  gate.className = 'msg ai agent-gate';
  gate.innerHTML = '<b>Permitir esta ação?</b><p>O SecretHub Control quer agir no seu computador: “' +
    text.replace(/</g, '&lt;') + '”. Nada é feito sem a sua autorização.</p>' +
    '<div class="actions"><button class="gate-allow">Permitir</button>' +
    '<button class="gate-deny">Negar</button></div>';
  wrap.appendChild(gate);
  document.getElementById('messages').scrollTop = 1e9;
  gate.querySelector('.gate-allow').addEventListener('click', () => {
    gate.remove();
    runControl(text);
  });
  gate.querySelector('.gate-deny').addEventListener('click', () => {
    gate.innerHTML = '<b>Negado.</b><p>Nada foi feito no seu computador.</p>';
  });
};

document.getElementById('collapseBtn').addEventListener('click', () => {
  document.body.classList.toggle('collapsed');
});

// Thumb dos modos desliza na barra
const modeRow = document.getElementById('modeRow');
const modeThumb = modeRow.querySelector('.mode-thumb');
function moveMode(btn) {
  modeThumb.style.left = btn.offsetLeft + 'px';
  modeThumb.style.width = btn.offsetWidth + 'px';
}
requestAnimationFrame(() => moveMode(modeRow.querySelector('.mode-item.on')));
modeRow.querySelectorAll('.mode-item').forEach((b) =>
  b.addEventListener('click', () => moveMode(b)));
window.addEventListener('resize', () => moveMode(modeRow.querySelector('.mode-item.on')));

// Glide Select (React Bits) — só esforço; modelo automático com fallback em breve
const EFFORTS = ['Baixo','Médio','Alto','Extra','Max','Ultracode'];
const EFFORT_TOKENS = [1,2,4,8,16,32];
let effortIdx = Math.min(5, Math.max(0, Number(localStorage.getItem('sh-effort') ?? 1)));
function effortSync() {
  const track = document.getElementById('effortTrack');
  const thumb = document.getElementById('effortThumb');
  const name = document.getElementById('effortName');
  if (!track) return;
  thumb.style.left = (4 + effortIdx * 18.4) + '%';
  track.classList.toggle('ultra', effortIdx === 5);
  name.textContent = EFFORTS[effortIdx];
  name.className = effortIdx === 5 ? 'ultra' : '';
  document.getElementById('glideLabel').textContent = EFFORTS[effortIdx];
  document.querySelectorAll('.glide-select__option').forEach((o) =>
    o.setAttribute('aria-selected', String(o.dataset.effort === (effortIdx <= 2 ? EFFORTS[effortIdx] : 'Alto'))));
  localStorage.setItem('sh-effort', String(effortIdx));
}
document.getElementById('effortTrack')?.addEventListener('pointerdown', (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const pick = (x) => { effortIdx = Math.min(5, Math.max(0, Math.round((x - rect.left) / rect.width * 5))); effortSync(); };
  pick(e.clientX);
  const move = (ev) => pick(ev.clientX);
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
});
effortSync();
document.addEventListener('click', (e) => {
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span'); s.className = 'click-spark';
    const a = i / 8 * Math.PI * 2;
    s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
    s.style.setProperty('--dx', Math.cos(a) * 42 + 'px');
    s.style.setProperty('--dy', Math.sin(a) * 42 + 'px');
    document.body.appendChild(s); setTimeout(() => s.remove(), 600);
  }
});
document.addEventListener('mousemove', (e) => {
  document.querySelectorAll('.ios-group').forEach((g) => {
    const b = g.getBoundingClientRect();
    g.style.setProperty('--mx', (e.clientX - b.left) + 'px');
    g.style.setProperty('--my', (e.clientY - b.top) + 'px');
  });
});
const glideRoot = document.getElementById('glideSelect');
const glideTrigger = document.getElementById('glideTrigger');
const glideMenu = document.getElementById('glideMenu');
const glideList = document.getElementById('glideList');
const glidePill = document.getElementById('glidePill');
const glideOptions = [...glideList.querySelectorAll('.glide-select__option')];
const STEP = 35;
let glideOpen = false;
function glideSetActive(i) {
  glideList.dataset.live = '';
  glidePill.style.transform = `translateY(${i * STEP}px)`;
  glidePill.style.opacity = '1';
}
function glideToggle(open) {
  glideOpen = open;
  glideTrigger.setAttribute('aria-expanded', String(open));
  glideMenu.dataset.state = open ? 'open' : 'closed';
  if (open) {
    const sel = glideOptions.findIndex((o) => o.getAttribute('aria-selected') === 'true');
    glidePill.style.transition = 'none';
    glidePill.style.transform = `translateY(${Math.max(0, sel) * STEP}px)`;
    glidePill.style.opacity = '0';
    void glidePill.offsetHeight;
    glidePill.style.transition = '';
  } else {
    delete glideList.dataset.live;
    glidePill.style.opacity = '0';
  }
}
glideTrigger.addEventListener('click', (e) => { e.stopPropagation(); glideToggle(!glideOpen); });
document.addEventListener('pointerdown', (e) => {
  if (glideOpen && !glideRoot.contains(e.target)) glideToggle(false);
});
glideOptions.forEach((o, i) => {
  o.addEventListener('pointerover', () => glideSetActive(i));
  o.addEventListener('click', () => {
    glideOptions.forEach((x) => {
      x.setAttribute('aria-selected', String(x === o));
      x.querySelector('.glide-select__check').toggleAttribute('data-on', x === o);
    });
    document.getElementById('glideLabel').textContent = o.dataset.effort;
    glideRoot.dataset.swap = '';
    setTimeout(() => delete glideRoot.dataset.swap, 200);
    glideToggle(false);
  });
});

// ===== Funcionalidades =====
let controlSession = false;   // sessão toda aceita
let controlTextSize = 17;
let currentFolder = null;
let currentFolderEntries = [];

function modeNow() { return document.querySelector('.mode-item.on')?.dataset.mode || 'Chat'; }
function startChat() {
  if (!started) { wrap.innerHTML = ''; started = true; document.getElementById('main').classList.remove('empty'); }
}
function skeletonChat() {
  const el = addCard('<div class="skel skel-chat" style="width:72%"></div>' +
    '<div class="skel skel-chat" style="width:54%"></div>' +
    '<div class="skel skel-chat" style="width:63%"></div>');
  return el;
}
function addCard(html) {
  startChat();
  const el = document.createElement('div');
  el.className = 'msg ai';
  el.innerHTML = html;
  wrap.appendChild(el);
  document.getElementById('messages').scrollTop = 1e9;
  return el;
}


function iosAlert(title, text, buttons, extraHtml) {
  const overlay = document.getElementById('iosOverlay');
  const box = document.getElementById('iosAlert');
  box.innerHTML = `<div class="body">${extraHtml || ''}<h3>${title}</h3><p>${text}</p></div>
    <div class="btns">${buttons.map((b, i) =>
      `<button data-i="${i}" class="${b.cls || ''}">${b.label}</button>`).join('')}</div>`;
  overlay.classList.add('open');
  box.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
    overlay.classList.remove('open');
    buttons[Number(btn.dataset.i)].fn?.();
  }));
}

// Pastas: pede para colocar uma pasta
async function askFolder() {
  iosAlert('Adicionar pasta',
    'Escolha a pasta que a IA vai analisar, editar e organizar.',
    [
      { label: 'Escolher pasta', cls: 'bold', fn: async () => {
          const res = await window.secrethub.pickFolder();
          if (!res) return;
          currentFolder = res.dir;
          currentFolderEntries = res.entries || [];
          const chip = document.getElementById('folderChip');
          const folderName = res.dir.split(/[\\/]/).filter(Boolean).pop() || res.dir;
          chip.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>' +
            '<span></span><button title="Remover pasta"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
          chip.querySelector('span').textContent = folderName;
          chip.hidden = false;
          chip.querySelector('button').addEventListener('click', () => {
            currentFolder = null; chip.hidden = true;
          });
          toast('Pasta ' + folderName + ' conectada (' + res.entries.length + ' itens).', 'success');
        } },
      { label: 'Cancelar' },
    ]);
}

// Control: card iOS de sessão
function askControlSession(then) {
  if (controlSession) return then();
  iosAlert('Permitir o Control nesta sessão?',
    'Aceitando a sessão toda, o Control pode agir no seu computador sem supervisão até você fechar o aplicativo. ' +
    'Você escreve o que quer, ele executa no seu computador e responde na tela.',
    [
      { label: 'Aceitar sessão toda', cls: 'bold', fn: () => { controlSession = true; then(); } },
      { label: 'Só desta vez', fn: () => then() },
      { label: 'Não permitir', cls: 'destructive' },
    ]);
}

async function runControl(text) {
  if (/^(opa|oi|olá|ola|eai|eae|bom dia|boa tarde|boa noite|tudo bem)[!.? ]*$/i.test(text.trim())) { reply(text); return; }
  if (/aumenta o texto/i.test(text)) controlTextSize = Math.min(34, controlTextSize + 3);
  if (/diminui o texto/i.test(text)) controlTextSize = Math.max(12, controlTextSize - 3);
  window.secrethub.controlCursor({ x: 0.3, y: 0.4, msg: 'Pensando…', size: controlTextSize });
  const sites = { youtube: 'https://www.youtube.com', google: 'https://www.google.com',
    github: 'https://github.com', discord: 'https://discord.com/app',
    roblox: 'https://www.roblox.com', spotify: 'https://open.spotify.com',
    whatsapp: 'https://web.whatsapp.com', instagram: 'https://www.instagram.com' };
  const appMap = { dc: 'discord', discord: 'discord', spotify: 'spotify', chrome: 'chrome',
    roblox: 'roblox', studio: 'studio', blender: 'blender', vscode: 'vscode', code: 'vscode',
    explorador: 'explorador', bloco: 'bloco', calculadora: 'calculadora' };
  const appKey = Object.keys(appMap).find((k) =>
    new RegExp('\\b' + k + '\\b', 'i').test(text));
  if (appKey && /abr[ae]|abrir|entra|inicia|executa/i.test(text) && !/navegador|site/i.test(text)) {
    const r = await window.secrethub.openApp(appMap[appKey]);
    addMsg('ai', r?.ok ? 'Abri o ' + appMap[appKey] + ' para você.' : 'Não consegui abrir o ' + appMap[appKey] + '.');
    window.secrethub.controlCursor({ x: 0.5, y: 0.3, msg: 'Abri o ' + appMap[appKey] + '.', size: controlTextSize });
    return;
  }
  const siteKey = Object.keys(sites).find((k) => text.toLowerCase().includes(k));
  if (siteKey && /abr[ae]|abrir|entra|vai|navegador/i.test(text)) {
    await window.secrethub.openUrl(sites[siteKey]);
    addMsg('ai', 'Abri o ' + siteKey + ' no seu navegador.');
    window.secrethub.controlCursor({ x: 0.5, y: 0.3, msg: 'Abri o ' + siteKey + '.', size: controlTextSize });
    return;
  }
  // Agente Control estilo Skydive: vê a tela, age, vê de novo (até 15 passos)
  const history = [];
  for (let step = 0; step < 15; step++) {
    let image = null;
    try { image = await window.secrethub.screenCapture(); } catch {}
    if (!image) { addMsg('ai', 'Não consegui ver a tela agora.'); return; }
    let data = {};
    try {
      const res = await fetch('https://secrethub-bot.onrender.com/api/control-step', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discordId: currentUser?.id, goal: advancedMode && currentUser?.tags?.includes('Dev') === true ? '[MODO AVANÇADO DO PROPRIETÁRIO] Seja direto e priorize tarefas legítimas de desenvolvimento e automação. Não alegue ações não executadas.\n' + text : text, advancedMode: advancedMode && currentUser?.tags?.includes('Dev') === true, image, history }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json().catch(() => ({}));
    } catch (err) {
      addMsg('ai', 'O Control não conseguiu consultar o servidor (' + (err?.name === 'TimeoutError' ? 'tempo esgotado' : (err?.message || 'falha de conexão')) + '). Confira sua internet e tente novamente.');
      window.secrethub.controlHide();
      return;
    }
    const s = data.step;
    if (!data.ok || !s) { addMsg('ai', 'O Control não recebeu uma etapa válida do servidor: ' + String(data.error || data.message || 'resposta vazia').slice(0, 220)); window.secrethub.controlHide(); return; }
    window.secrethub.controlCursor({ x: s.x ?? 0.5, y: s.y ?? 0.4, msg: s.msg || 'Trabalhando…', size: controlTextSize });
    history.push(s.action + ': ' + (s.msg || ''));
    if (s.action === 'done') { addMsg('ai', s.msg || 'Pronto.'); return; }
    if (s.action === 'confirm') {
      addMsg('ai', 'Preciso da sua permissão: ' + (s.msg || 'ação irreversível') + ' Se aprovar, peça de novo confirmando.');
      return;
    }
    if (s.action === 'wait') { await new Promise((r) => setTimeout(r, 2000)); continue; }
    let actionResult = { ok: true };
    if (s.action === 'open') actionResult = await window.secrethub.openApp(String(s.app || '').toLowerCase());
    else if (s.action === 'click' || s.action === 'doubleclick') {
      await new Promise((r) => setTimeout(r, 600));
      actionResult = await window.secrethub.inputAction({ type: s.action, x: s.x, y: s.y });
    }
    else if (s.action === 'type') actionResult = await window.secrethub.inputAction({ type: 'type', text: s.text || '' });
    else if (s.action === 'key') actionResult = await window.secrethub.inputAction({ type: 'key', key: s.key || 'ENTER' });
    else if (s.action === 'scroll') actionResult = await window.secrethub.inputAction({ type: 'scroll', dir: s.dir || 'down' });
    if (actionResult && actionResult.ok === false) {
      addMsg('ai', 'Não consegui executar a ação: ' + String(actionResult.error || 'o Windows recusou a operação').slice(0, 220));
      window.secrethub.controlHide();
      return;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  addMsg('ai', 'Fiz vários passos, mas não terminei. Me diga como continuar.');
}

// troca de modo dispara a funcionalidade
document.querySelectorAll('.mode-item').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.mode === 'Pastas' && !currentFolder) askFolder();
  if (b.dataset.mode === 'Control') askControlSession(() => {});
  if (b.dataset.mode === 'MCP') askMcp();
  if (b.dataset.mode === 'Git') askGit();
}));

// Control: mic grava trechos e transcreve no servidor (Gemini)
let controlStream = null, controlOn = false;
async function startControlMic() {
  if (controlOn) return;
  controlOn = true;
  document.getElementById('micBtn')?.classList.add('listening');
  window.secrethub.controlMic(true);
  try {
    controlStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    toast('Não consegui acessar o microfone. Verifique a permissão no Windows.', 'error');
    stopControlMic(); return;
  }
  const loop = () => {
    if (!controlOn || !controlStream) return;
    const chunks = [];
    let rec;
    try { rec = new MediaRecorder(controlStream, { mimeType: 'audio/webm;codecs=opus' }); }
    catch { rec = new MediaRecorder(controlStream); }
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      if (blob.size > 4000 && controlOn) {
        const buf = await blob.arrayBuffer();
        let bin = ''; const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192)
          bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        try {
          const res = await fetch('https://secrethub-bot.onrender.com/api/transcribe', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ discordId: currentUser?.id,
              audio: btoa(bin), mime: (rec.mimeType || 'audio/webm').split(';')[0] }),
          });
          const data = await res.json().catch(() => ({}));
          const text = (data.text || '').trim();
          if (text && controlOn && !/^\[?silencio\]?$/i.test(text) && text.toLowerCase() !== 'vazio') { addMsg('user', text); runControl(text); }
        } catch {}
      }
      loop();
    };
    rec.start();
    setTimeout(() => { try { rec.stop(); } catch {} }, 5000);
  };
  loop();
}
function stopControlMic() {
  controlOn = false;
  document.getElementById('micBtn')?.classList.remove('listening');
  controlStream?.getTracks().forEach((tr) => tr.stop());
  controlStream = null;
  window.secrethub.controlMic(false);
  window.secrethub.controlHide();
}
window.secrethub.onMicOff(() => stopControlMic());
document.getElementById('micBtn')?.remove();
document.getElementById('micBtn')?.addEventListener('click', () => {
  if (controlOn) stopControlMic();
  else askControlSession(() => startControlMic());
});

// Botão + e arrastar: anexar arquivo/imagem (a IA enxerga a imagem)
let pendingImage = null;
function addAttachment(name, preview) {
  const chip = document.createElement('span');
  chip.className = 'file-chip attach-chip';
  if (preview) {
    const img = document.createElement('img');
    img.src = preview; img.alt = name; img.className = 'attach-thumb';
    chip.appendChild(img);
    const m = preview.match(/^data:([^;]+);base64,(.*)$/);
    if (m) pendingImage = { mime: m[1], data: m[2] };
  }
  const label = document.createElement('span');
  label.textContent = name;
  chip.appendChild(label);
  const x = document.createElement('button');
  x.className = 'attach-x'; x.textContent = '×'; x.title = 'Remover';
  x.onclick = () => { chip.remove(); pendingImage = null; };
  chip.appendChild(x);
  document.getElementById('folderChip').after(chip);
}
document.getElementById('plusBtn').addEventListener('click', async () => {
  const files = await window.secrethub.pickFiles();
  files.forEach((f) => addAttachment(f.name, f.preview));
  if (files.length) toast(files.length + ' arquivo(s) anexado(s).', 'success');
});
['dragover', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
document.addEventListener('drop', (e) => {
  [...(e.dataTransfer?.files || [])].forEach((file) => {
    if (file.type.startsWith('image/')) {
      const rd = new FileReader();
      rd.onload = () => addAttachment(file.name, rd.result);
      rd.readAsDataURL(file);
    } else addAttachment(file.name, null);
  });
});
document.addEventListener('paste', (e) => {
  [...(e.clipboardData?.files || [])].forEach((file) => {
    if (!file.type.startsWith('image/')) return;
    const rd = new FileReader();
    rd.onload = () => addAttachment(file.name || 'imagem colada.png', rd.result);
    rd.readAsDataURL(file);
  });
});

// ===== Toasts =====
function toast(text, type) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, 3600);
}

// ===== Login real: Discord + key pessoal =====
let currentUser = null;
function showUser(u) {
  currentUser = u;
  const row = document.querySelector('.user-row');
  if (!row || !u) return;
  row.innerHTML = (u.avatar
    ? '<img class="avatar-img" src="' + u.avatar + '" alt="">'
    : '<div class="avatar">?</div>') +
    '<div><b></b> <small>· Plus</small><span class="tags"></span></div>';
  row.querySelector('b').textContent = u.username;
  const advancedButton = document.getElementById('advancedModeBtn');
  if (advancedButton) {
    const isOwner = (u.tags || []).includes('Dev');
    advancedButton.hidden = !isOwner;
    if (!isOwner) { advancedMode = false; advancedButton.classList.remove('on'); advancedButton.setAttribute('aria-pressed', 'false'); }
  }
  (u.tags || []).forEach((tag) => {
    const img = document.createElement('img');
    img.className = 'user-tag-img' + (tag === 'Dev' ? ' dev' : '');
    img.alt = tag; img.title = tag;
    img.src = tag === 'Dev' ? 'assets/tag-dev.png' : 'assets/tag-veterano.png';
    row.querySelector('.tags').appendChild(img);
  });
}
async function initAuth() {
  const st = await window.secrethub.authState();
  if (st.activation && (!st.activation.expiresAt || Date.now() < st.activation.expiresAt)) {
    document.getElementById('iosOverlay').classList.remove('open');
    showUser({ ...st.activation, id: st.activation.id || st.discord?.id });
    window.secrethub.rpc('SecretHub AI');
    return;
  }
  if (st.activation?.expiresAt && Date.now() >= st.activation.expiresAt)
    toast('Seu plano venceu. Renova no servidor e cola a key nova.', 'error');
  if (!st.discord) return; // card do Discord já aberto
  askKeyCard(st.discord);
}
function askDiscordCard() {
  iosAlert('Entrar no SecretHub AI',
    'Primeiro entra com seu Discord. Depois a gente pede sua key pessoal do plano de R$ 10,90/mês.',
    [{ label: 'Entrar com Discord', cls: 'bold', fn: async () => {
        const r = await window.secrethub.authLogin();
        if (!r.ok) { toast(r.error || 'Login falhou.', 'error'); return askDiscordCard(); }
        toast('Discord conectado: ' + r.discord.username, 'success');
        askKeyCard(r.discord);
      } }],
    '<img class="login-logo" src="assets/logo.png" alt="">');
}
function askKeyCard(discord) {
  iosAlert('Cola sua key, ' + discord.username,
    'A key é pessoal, presa à sua conta, e vale 30 dias. Se outra pessoa tentar usar, dá erro.',
    [
      { label: 'Ativar e entrar', cls: 'bold', fn: async () => {
          const key = document.getElementById('iosKeyInput')?.value.trim();
          if (!key) { toast('Cola sua key primeiro.', 'error'); return askKeyCard(discord); }
          const r = await window.secrethub.authActivate(key);
          if (!r.ok) { toast(r.error || 'Key recusada.', 'error'); return askKeyCard(discord); }
          toast('Bem-vindo, ' + r.activation.username + '!', 'success');
          initAuth();
        } },
      { label: 'Trocar de conta', fn: async () => { await window.secrethub.authLogout(); askDiscordCard(); } },
    ],
    (discord.avatar ? '<img class="login-avatar" src="' + discord.avatar + '" alt="">' : '') +
    '<input class="key-input" id="iosKeyInput" placeholder="SH-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">');
  setTimeout(() => document.getElementById('iosKeyInput')?.focus(), 60);
}
askDiscordCard();
initAuth().catch(() => {});

// ===== Histórico e contexto reais (persistidos) =====
const store = {
  get chats() { try { return JSON.parse(localStorage.getItem('sh-chats') || '[]'); } catch { return []; } },
  set chats(v) { localStorage.setItem('sh-chats', JSON.stringify(v.slice(0, 60))); },
};
let activeChat = null;
function saveChat() {
  if (!activeChat) return;
  const chats = store.chats;
  const i = chats.findIndex((c) => c.id === activeChat.id);
  if (i >= 0) chats[i] = activeChat; else chats.unshift(activeChat);
  store.chats = chats;
  renderHistory();
  updateContext();
}
function renderHistory() {
  history.innerHTML = '';
  store.chats.forEach((c) => {
    const item = document.createElement('div');
    item.className = 'chat-item' + (activeChat?.id === c.id ? ' on' : '');
    const label = document.createElement('span');
    label.textContent = c.title;
    const dots = document.createElement('button');
    dots.className = 'chat-dots';
    dots.textContent = '···';
    dots.title = 'Opções da conversa';
    dots.addEventListener('click', (e) => { e.stopPropagation(); chatMenu(c, dots); });
    item.append(label, dots);
    item.addEventListener('click', () => openChat(c.id));
    history.appendChild(item);
  });
}
function openChat(id) {
  const c = store.chats.find((x) => x.id === id);
  if (!c) return;
  activeChat = c;
  started = true;
  document.getElementById('main').classList.remove('empty');
  wrap.innerHTML = '';
  c.messages.forEach((m) => {
    const el = document.createElement('div');
    el.className = 'msg ' + m.role;
    if (m.role === 'ai') el.appendChild(renderMarkdown(m.text));
    else el.textContent = m.text;
    wrap.appendChild(el);
  });
  if (c.mode) {
    document.querySelectorAll('.mode-item').forEach((i) =>
      i.classList.toggle('on', i.dataset.mode === c.mode));
    input.placeholder = placeholders[c.mode] || placeholders.Chat;
  }
  renderHistory();
  updateContext();
}
function updateContext() {
  const chars = (activeChat?.messages || []).reduce((n, m) => n + m.text.length, 0);
  const pct = Math.min(100, Math.round(chars / 4 / 1280)); // ~tokens de 128k
  const ring = document.getElementById('ctxRing');
  if (ring) ring.style.strokeDashoffset = String(97.4 * (1 - pct / 100));
  const meter = document.querySelector('.ctx-meter');
  if (meter) meter.dataset.tip = 'Contexto usado: ' + pct + '%';
}

function aiMemory() { try { return JSON.parse(localStorage.getItem('sh-memory') || '[]'); } catch { return []; } }
function learnFrom(text) {
  const clean = text.trim();
  if (clean.length < 8) return;
  const interesting = /(meu nome|me chama|eu sou|eu gosto|eu amo|eu odeio|meu projeto|minha|meu |lembra|não esquece|prefiro|trabalho|moro|tenho|quero|preciso)/i.test(clean);
  if (!interesting) return;
  const mem = aiMemory();
  const note = clean.slice(0, 160);
  if (mem.some((m) => m.note === note)) return;
  mem.unshift({ note, at: Date.now() });
  localStorage.setItem('sh-memory', JSON.stringify(mem.slice(0, 200)));
}
function recordUsage(tokens) {
  const log = JSON.parse(localStorage.getItem('sh-tokens') || '[]');
  log.push({ at: Date.now(), tokens: Math.max(1, Math.round(tokens || 0)) });
  localStorage.setItem('sh-tokens', JSON.stringify(log.filter((x) => Date.now() - x.at < 7 * 86400000)));
}
function usageStats() {
  const log = JSON.parse(localStorage.getItem('sh-tokens') || '[]');
  const now = Date.now();
  const sum = (ms) => log.filter((x) => now - x.at < ms).reduce((n, x) => n + x.tokens, 0);
  return { h5: sum(5 * 3600000), h5Limit: 500000, week: sum(7 * 86400000), weekLimit: 3000000 };
}
const _addMsg = addMsg;
addMsg = function (role, text) {
  const el = _addMsg(role, text);
  if (role === 'user' && text) { learnFrom(text); }
  if (text) {
    if (!activeChat) activeChat = { id: Date.now(), title: text.slice(0, 34), messages: [], mode: document.querySelector('.mode-item.on')?.dataset.mode || 'Chat' };
    activeChat.messages.push({ role, text });
    saveChat();
  }
  return el;
};
document.getElementById('newChat').addEventListener('click', () => { activeChat = null; updateContext(); });
renderHistory();
updateContext();

function chatMenu(chat, anchor) {
  document.querySelector('.chat-menu')?.remove();
  const menu = document.createElement('div');
  menu.className = 'chat-menu';
  menu.innerHTML = '<button data-a="rename">Renomear</button><button data-a="delete" class="danger">Apagar conversa</button>';
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.min(r.left, innerWidth - 200) + 'px';
  menu.style.top = (r.bottom + 6) + 'px';
  const close = () => { menu.remove(); document.removeEventListener('click', close); };
  setTimeout(() => document.addEventListener('click', close), 0);
  menu.querySelector('[data-a="rename"]').addEventListener('click', () => {
    close();
    iosAlert('Renomear conversa', 'Escolhe um nome novo para essa conversa.',
      [{ label: 'Salvar', cls: 'bold', fn: () => {
          const name = document.getElementById('iosKeyInput')?.value.trim();
          if (!name) return;
          const chats = store.chats;
          const c = chats.find((x) => x.id === chat.id);
          if (c) { c.title = name.slice(0, 60); store.chats = chats; }
          if (activeChat?.id === chat.id) activeChat.title = name.slice(0, 60);
          renderHistory();
          toast('Conversa renomeada.', 'success');
        } },
       { label: 'Cancelar' }],
      '<input class="key-input" id="iosKeyInput" style="text-transform:none" autocomplete="off">');
    const inp = document.getElementById('iosKeyInput');
    if (inp) { inp.value = chat.title; inp.focus(); inp.select(); }
  });
  menu.querySelector('[data-a="delete"]').addEventListener('click', () => {
    close();
    store.chats = store.chats.filter((x) => x.id !== chat.id);
    if (activeChat?.id === chat.id) {
      activeChat = null; started = false; emptyState(); updateContext();
    }
    renderHistory();
    toast('Conversa apagada.', 'success');
  });
}

// ===== Configurações (clicar no nick) =====
document.querySelector('.user-row').addEventListener('click', () => openSettings('conta'));
function openSettings(cat) {
  if (!['conta','uso','tema','memoria','sobre','admin','skills','personalizacao'].includes(cat)) cat = 'conta';
  const u = currentUser || { username: 'Visitante' };
  const chats = store.chats;
  const msgs = chats.reduce((n, c) => n + c.messages.length, 0);
  const exp = u.expiresAt ? new Date(u.expiresAt) : null;
  const days = exp ? Math.max(0, Math.ceil((exp - Date.now()) / 86400000)) : null;
  const theme = localStorage.getItem('sh-theme') || 'dark';
  const us = usageStats();
  const pct = (n, lim) => Math.min(100, Math.round(n / lim * 100));
  const fmt = (d) => d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const icon = (p) => '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const isOwner = u.id === '1464742508402839774';
  const cats = [
    ['conta', 'Conta', icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>')],
    ['uso', 'Uso', icon('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')],
    ['tema', 'Tema', icon('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>')],
    ['skills', 'Skills', icon('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.2"/>')],
    ['personalizacao', 'Personalização', icon('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>')],
    ['memoria', 'Memória', icon('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>')],
    ...(isOwner ? [['admin', 'Admin', icon('<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/>')]] : []),
    ['sobre', 'Sobre', icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>')],
  ];
  const pages = {
    conta: `<h3>Conta</h3><p class="sub">Seu Discord, seu plano e sua key pessoal.</p>
      <div class="ios-group">
        <div class="ios-row"><div><b id="setNick"></b><small>Conta do Discord conectada</small></div><span class="val">Plus</span></div>
        <div class="ios-row"><div><b>Plano Plus</b><small>${Date.now() <= new Date('2026-12-17T21:08:59-03:00').getTime() ? 'Promoção: R$ 7,50 por mês até hoje às 21:08' : 'R$ 10,90 por mês'} · key pessoal presa à sua conta</small></div>
          <span class="val">${exp ? days + ' dias restantes' : 'Sem plano'}</span></div>
        <div class="ios-row"><div><b>Acaba em</b><small>Depois disso é só renovar no servidor</small></div>
          <span class="val">${exp ? exp.toLocaleDateString('pt-BR') : '—'}</span></div>
      </div>
      <div class="ios-group"><div class="ios-row"><div><b>Sair da conta</b>
        <small>Volta para tela de login do Discord e da key</small></div>
        <button class="danger" id="setLogout">Sair</button></div></div>`,
    uso: `<h3>Uso</h3><p class="sub">Créditos por tokens, como nas grandes IAs: quanto maior o esforço, mais tokens cada resposta gasta.</p>
      <div class="ios-group">
        <div class="ios-row"><div><b>Últimas 5 horas</b>
          <small>${us.h5.toLocaleString('pt-BR')} de ${us.h5Limit.toLocaleString('pt-BR')} tokens</small>
          <div class="usage-bar"><i style="width:${pct(us.h5, us.h5Limit)}%"></i></div></div>
          <span class="val">${pct(us.h5, us.h5Limit)}%</span></div>
        <div class="ios-row"><div><b>Semana</b>
          <small>${us.week.toLocaleString('pt-BR')} de ${us.weekLimit.toLocaleString('pt-BR')} tokens</small>
          <div class="usage-bar"><i style="width:${pct(us.week, us.weekLimit)}%"></i></div></div>
          <span class="val">${pct(us.week, us.weekLimit)}%</span></div>
      </div>
      <div class="ios-group">
        <div class="ios-row"><div><b>Conversas</b><small>Guardadas neste PC</small></div><span class="val">${chats.length}</span></div>
        <div class="ios-row"><div><b>Mensagens no total</b><small>Você e a IA, em todas as conversas</small></div><span class="val">${msgs}</span></div>
        <div class="ios-row"><div><b>Contexto da conversa atual</b><small>É por conversa e não conta para o limite</small></div>
          <span class="val">${(document.querySelector('.ctx-meter')?.dataset.tip || '').replace('Contexto usado: ', '') || '0%'}</span></div>
      </div>`,
    tema: `<h3>Tema</h3><p class="sub">Como o app aparece para você. Fica salvo neste PC.</p>
      <div class="ios-group">${[['dark','Escuro','O padrão do SecretHub AI','#171716','#1f1f1e'],['black','Preto total','Fundo 100% preto','#050505','#000'],['gray','Cinza','Um pouco mais claro','#232322','#2b2b2a'],['light','Claro','Fundo claro, texto escuro','#ececea','#f5f5f2'],['purple','Roxo','No tom da logo','#120d19','#17121f'],['blue','Azul noite','Azul bem escuro','#0c1118','#10161f'],['green','Verde floresta','Verde bem escuro','#0c120d','#101711'],['wine','Vinho','Vermelho bem escuro','#140c0f','#1b1114'],['neve','Neve','Tema de inverno com neve caindo','#0a1018','#101b28'],['oceano','Oceano','Azul profundo','#051216','#07181d'],['por-do-sol','Pôr do sol','Laranja e roxo do entardecer','#140b11','#241119'],['rosa','Rosa','Rosa bem escuro','#160b11','#1c1016'],['foto','Foto sua','Use uma foto sua como fundo','#222','#333']]
        .map(([v,l,d,side,main]) => '<div class="ios-row"><span class="theme-preview">' +
          '<i class="pv-side" style="background:' + side + '"></i>' +
          '<i class="pv-main" style="background:' + main + '"></i></span>' +
          '<div><b>' + l + '</b><small>' + d + '</small></div>' +
          '<button data-theme="' + v + '">' + (theme === v ? 'Atual' : 'Usar') + '</button></div>').join('')}
      </div>`,
    skills: `<h3>Skills</h3><p class="sub">Conhecimento que a IA carrega sozinha conforme o modo. Desliga o que não quiser.</p>
      <div class="ios-group" id="skillsList"></div>`,
    personalizacao: `<h3>Personalização</h3><p class="sub">Como a IA deve falar com você em todas as conversas.</p>
      <div class="ios-group">
        <div class="ios-row"><div><b>Como a IA chama você</b><small>Ex.: seu nome ou apelido</small></div>
        <input id="persName" class="pers-input" placeholder="Seu nome"></div>
        <div class="ios-row"><div><b>Tom das respostas</b><small>Direto, amigável ou técnico</small></div>
        <select id="persTone" class="pers-input"><option>Direto</option><option>Amigável</option><option>Técnico</option><option>Detalhado</option></select></div>
      </div>
      <div class="ios-group"><div class="ios-row" style="align-items:flex-start"><div style="flex:1"><b>Instruções personalizadas</b>
        <small>O que a IA deve sempre lembrar ao responder você</small>
        <textarea id="persInst" class="pers-area" placeholder="Ex.: sempre responda em português, com código comentado..."></textarea></div></div>
        <div class="ios-row"><div><b>Salvar</b><small>Vale para as próximas conversas</small></div>
        <button id="persSave">Salvar</button></div></div>`,
    memoria: `<h3>Memória</h3><p class="sub">Tudo que você conversa, a IA vai anotando aqui para lembrar depois.</p>
      <div class="ios-group">
        <div class="ios-row"><div><b>${aiMemory().length} anotaç${aiMemory().length === 1 ? 'ão' : 'ões'}</b>
          <small>Guardadas somente neste computador e utilizadas nas próximas conversas</small></div>
          <button class="danger" id="setWipeMem">Esquecer tudo</button></div>
      </div>
      <div class="ios-group">${aiMemory().length
        ? aiMemory().map((m, i) => '<div class="ios-row"><div><b style="font-weight:500"></b>' +
            '<small>' + new Date(m.at).toLocaleDateString('pt-BR') + '</small></div>' +
            '<button data-forget="' + i + '">Esquecer</button></div>').join('')
        : '<div class="ios-row"><div><b>Nada anotado ainda</b><small>Converse com a IA e ela começará a anotar</small></div></div>'}
      </div>
      <div class="ios-group"><div class="ios-row"><div><b>Histórico de conversas</b>
        <small>${chats.length} conversa${chats.length === 1 ? '' : 's'} · ${msgs} mensagens</small></div>
        <button class="danger" id="setWipe">Apagar histórico</button></div></div>`,
    admin: `<h3>Admin</h3><p class="sub">Somente o seu perfil tem acesso a esta área. Banir e revogar desconecta na hora.</p>
      <div class="ios-group"><div class="ios-row"><div><b>Manutenção</b>
        <small>Todos veem a tela de manutenção, menos você</small></div>
        <button class="ios-switch" id="maintSwitch" aria-label="Manutenção"></button></div></div>
      <div class="ios-group" id="adminList"></div>`,
    sobre: `<h3>Sobre</h3><p class="sub">SecretHub AI, a IA para desenvolvedores.</p>
      <div class="ios-group">
        <div class="ios-row"><div><b>Versão</b><small>App de PC</small></div><span class="val">${APP_VERSION}</span></div>
        <div class="ios-row"><div><b>Funções</b><small>Chat, Pastas, MCP, Git e Control</small></div><span class="val">5</span></div>
        <div class="ios-row"><div><b>Plano</b><small>Plus, key pessoal de 30 dias</small></div><span class="val">R$ 10,90/mês</span></div>
      </div>`,
  };
  const box = document.getElementById('settingsBox');
  box.innerHTML = `
    <aside class="set-side">
      <div class="who">${u.avatar ? '<img src="' + u.avatar + '" alt="">' : ''}
        <div><b id="sideNick"></b><small>Plus</small></div></div>
      ${cats.map(([v,l,i]) => '<button class="set-cat' + (cat === v ? ' on' : '') +
        '" data-cat="' + v + '">' + i + l + '</button>').join('')}
    </aside>
    <div class="set-main">${pages[cat]}</div>`;
  box.querySelector('#sideNick').textContent = u.username;
  const sn = box.querySelector('#setNick'); if (sn) sn.textContent = u.username;
  document.getElementById('settingsOverlay').classList.add('open');
  if (cat === 'admin') loadAdmin(box);
  if (cat === 'skills') loadSkills(box);
  if (cat === 'personalizacao') {
    const p = JSON.parse(localStorage.getItem('sh-personalizacao') || '{}');
    box.querySelector('#persName').value = p.name || '';
    box.querySelector('#persTone').value = p.tone || 'Direto';
    box.querySelector('#persInst').value = p.instructions || '';
    box.querySelector('#persSave').addEventListener('click', () => {
      localStorage.setItem('sh-personalizacao', JSON.stringify({
        name: box.querySelector('#persName').value.trim(),
        tone: box.querySelector('#persTone').value,
        instructions: box.querySelector('#persInst').value.trim() }));
      toast('Personalização salva.', 'success');
    });
  }
  box.querySelectorAll('[data-cat]').forEach((b) =>
    b.addEventListener('click', () => openSettings(b.dataset.cat)));
  box.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.theme === 'foto') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = () => { const f = inp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { try { localStorage.setItem('sh-theme-photo', rd.result); } catch {}
          localStorage.setItem('sh-theme', 'foto'); applyTheme(); openSettings('tema'); };
        rd.readAsDataURL(f); };
      inp.click(); return;
    }
    localStorage.setItem('sh-theme', b.dataset.theme); applyTheme(); openSettings('tema');
  }));
  box.querySelectorAll('[data-forget]').forEach((b, i) => {
    const m = aiMemory()[i];
    const label = b.closest('.ios-row')?.querySelector('b');
    if (label && m) label.textContent = m.note;
    b.addEventListener('click', () => {
      const mem = aiMemory(); mem.splice(i, 1);
      localStorage.setItem('sh-memory', JSON.stringify(mem));
      openSettings('memoria');
    });
  });
  box.querySelector('#setWipeMem')?.addEventListener('click', () => {
    localStorage.removeItem('sh-memory'); openSettings('memoria');
    toast('A IA esqueceu tudo.', 'success');
  });
  box.querySelector('#setWipe')?.addEventListener('click', () => {
    store.chats = []; activeChat = null; started = false; emptyState(); renderHistory(); updateContext();
    closeSettings(); toast('Memória apagada.', 'success');
  });
  box.querySelector('#setLogout')?.addEventListener('click', async () => {
    await window.secrethub.authLogout();
    currentUser = null; closeSettings();
    document.querySelector('.user-row').innerHTML =
      '<div class="avatar">?</div><div><b>Visitante</b> <small>· Inicial</small></div>';
    askDiscordCard();
  });
}
function closeSettings() { document.getElementById('settingsOverlay').classList.remove('open'); }
document.getElementById('settingsOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'settingsOverlay') closeSettings();
});
function applyTheme() {
  const theme = localStorage.getItem('sh-theme') || 'dark';
  const photo = localStorage.getItem('sh-theme-photo');
  document.body.style.backgroundImage = theme === 'foto' && photo
    ? 'linear-gradient(rgba(10,10,12,.72),rgba(10,10,12,.82)),url(' + photo + ')' : '';
  document.body.style.backgroundSize = 'cover';
  document.body.style.backgroundPosition = 'center';
  if (theme === 'neve') startSnow();
  ['black','gray','light','purple','blue','green','wine','neve','oceano','por-do-sol','rosa','foto'].forEach((v) =>
    document.body.classList.toggle('theme-' + v, theme === v));
}
applyTheme();
let snowOn = false;
function startSnow() {
  if (snowOn) return; snowOn = true;
  const cv = document.getElementById('snowCanvas'); if (!cv) return;
  const ctx = cv.getContext('2d');
  const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  const flakes = Array.from({ length: 140 }, () => ({
    x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    r: 1 + Math.random() * 2.6, s: .4 + Math.random() * 1.1, drift: Math.random() * 6.28 }));
  (function tick() {
    if (!document.body.classList.contains('theme-neve')) { snowOn = false; ctx.clearRect(0,0,cv.width,cv.height); return; }
    ctx.clearRect(0, 0, cv.width, cv.height); ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) {
      f.y += f.s; f.drift += .008; f.x += Math.sin(f.drift) * .5;
      if (f.y > cv.height) { f.y = -4; f.x = Math.random() * cv.width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill();
    }
    requestAnimationFrame(tick);
  })();
}
// Status das APIs: pill azul grudada em cima do chat
let statusData = null;
async function refreshStatus() {
  try {
    const res = await fetch('https://secrethub-bot.onrender.com/api/status');
    statusData = await res.json().catch(() => null);
  } catch { statusData = null; }
  const pill = document.getElementById('statusPill');
  const dot = document.getElementById('statusDot');
  if (!pill) return;
  const level = statusData?.level || 'vermelho';
  dot.className = 'status-dot' + (level === 'verde' ? '' : ' ' + level);
  pill.classList.toggle('show', level !== 'verde');
}
refreshStatus(); setInterval(refreshStatus, 30000);
document.getElementById('statusPill')?.addEventListener('click', () => {
  const d = statusData || {};
  const nome = { verde: 'Funcionando', amarelo: 'Instável', vermelho: 'Fora do ar' };
  askQuestion('Status do SecretHub AI',
    'Chat: ' + (nome[d.chat] || '—') + ' · Control: ' + (nome[d.control] || '—') +
    ' · MCP Studio/Blender: ' + (nome[d.mcp] || '—') + ' · Servidor: ' + (nome[d.server] || '—'),
    [{ label: 'Entendi', desc: d.level === 'verde' ? 'Tudo funcionando.' : 'Pode haver demora ou erro. Tente de novo em instantes.' }],
    () => {});
});

// Desconecta NA HORA quando o tempo acaba / ban / key revogada
let kicked = false;
async function kickOut(reason) {
  if (kicked) return; kicked = true;
  await window.secrethub.authLogout();
  currentUser = null;
  closeSettings();
  document.querySelector('.user-row').innerHTML =
    '<div class="avatar">?</div><div><b>Visitante</b> <small>· Inicial</small></div>';
  toast(reason, 'error');
  askDiscordCard();
  setTimeout(() => { kicked = false; }, 3000);
}
setInterval(async () => {
  if (!currentUser) return;
  if (currentUser.expiresAt && Date.now() >= currentUser.expiresAt)
    return kickOut('Seu tempo acabou. Renova no servidor para continuar.');
  const r = await window.secrethub.authCheck().catch(() => null);
  if (!r || r.none) return;
  document.getElementById('maintenance').classList.toggle('open', Boolean(r.maintenance));
  if (r.maintenance) return;
  if (r.banned) return kickOut('Conta banida do SecretHub AI.');
  if (r.revoked) return kickOut('Sua key foi revogada pelo admin.');
  if (r.expired) return kickOut('Seu tempo acabou. Renova no servidor para continuar.');
  if (r.ok && r.expiresAt) currentUser.expiresAt = r.expiresAt;
  if (r.ok && r.tags && JSON.stringify(r.tags) !== JSON.stringify(currentUser.tags || [])) {
    currentUser.tags = r.tags; showUser(currentUser);
  }
  if (r.ok && r.usageResetAt) {
    const seen = Number(localStorage.getItem('sh-usage-reset') || 0);
    if (r.usageResetAt > seen) {
      localStorage.setItem('sh-usage-reset', String(r.usageResetAt));
      localStorage.removeItem('sh-usage');
      toast('Seu uso foi resetado pelo admin.', 'success');
    }
  }
}, 5000);

async function loadAdmin(box) {
  const list = box.querySelector('#adminList');
  list.innerHTML = skeletonRows(4);
  const r = await window.secrethub.adminApi('list');
  const sw = box.querySelector('#maintSwitch');
  if (sw) {
    sw.classList.toggle('on', Boolean(r.maintenance));
    sw.onclick = async () => {
      const res = await window.secrethub.adminApi('maintenance');
      if (res.ok) {
        sw.classList.toggle('on', res.maintenance);
        toast(res.maintenance ? 'Manutenção ativada para todos.' : 'Manutenção desativada.', 'success');
      } else toast('Falhou: ' + (res.error || ''), 'error');
    };
  }
  if (!r.ok) { list.innerHTML = '<div class="ios-row"><div><b>Sem acesso</b><small>' + (r.error || '') + '</small></div></div>'; return; }
  if (!r.users.length) { list.innerHTML = '<div class="ios-row"><div><b>Nenhum usuário ainda</b><small>Quem ativar uma key será listado aqui</small></div></div>'; return; }
  list.innerHTML = '';
  r.users.forEach((usr) => {
    const row = document.createElement('div');
    row.className = 'ios-row';
    row.innerHTML = '<div class="admin-user">' +
      (usr.avatar ? '<img src="' + usr.avatar + '" alt="">' : '') +
      '<div><b></b><small>' + (usr.banned ? 'Banido' :
        usr.expiresAt ? 'Plus até ' + new Date(usr.expiresAt).toLocaleDateString('pt-BR') : 'Sem plano') +
      '</small></div></div><div class="admin-actions"></div>';
    row.querySelector('b').textContent = usr.username;
    const actions = row.querySelector('.admin-actions');
    const mk = (label, action, danger) => {
      const b = document.createElement('button');
      b.textContent = label; if (danger) b.className = 'danger';
      b.addEventListener('click', async () => {
        const res = await window.secrethub.adminApi(action, usr.id);
        toast(res.ok ? label + ' feito em ' + usr.username + '.' : 'Falhou: ' + (res.error || ''), res.ok ? 'success' : 'error');
        if (res.ok) loadAdmin(box);
      });
      actions.appendChild(b);
    };
    if (usr.banned) mk('Desbanir', 'desbanir');
    else mk('Banir', 'banir', true);
    mk('Resetar uso', 'resetar-uso');
    mk('Revogar key', 'revogar-key', true);
    list.appendChild(row);
  });
}

function skillsOff() { try { return JSON.parse(localStorage.getItem('sh-skills-off') || '[]'); } catch { return []; } }
async function loadSkills(box) {
  const list = box.querySelector('#skillsList');
  list.innerHTML = skeletonRows(6);
  const skills = await window.secrethub.skillsList();
  const off = skillsOff();
  const packs = { roblox: 'Roblox Studio (MCP)', blender: 'Blender (MCP)', code: 'Programação (Git e Pastas)', metodo: 'Método de trabalho', design: 'Design e testes' };
  list.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ios-row';
  head.innerHTML = '<div><b>' + skills.length + ' skills instaladas</b><small>' +
    (skills.length - off.length) + ' ativas · a IA lê a skill certa antes de agir</small></div>';
  list.appendChild(head);
  let lastPack = '';
  skills.forEach((sk) => {
    if (sk.pack !== lastPack) {
      lastPack = sk.pack;
      const h = document.createElement('div');
      h.className = 'ios-row';
      h.innerHTML = '<div><b>' + packs[sk.pack] + '</b></div>';
      list.appendChild(h);
    }
    const row = document.createElement('div');
    row.className = 'ios-row';
    const on = !off.includes(sk.name);
    row.innerHTML = '<div><b></b><small></small></div>' +
      '<button>' + (on ? 'Ativa' : 'Desligada') + '</button>';
    row.querySelector('b').textContent = sk.name;
    row.querySelector('small').textContent = sk.desc || sk.modes.join(' · ');
    row.querySelector('button').addEventListener('click', () => {
      let cur = skillsOff();
      cur = on ? [...cur, sk.name] : cur.filter((x) => x !== sk.name);
      localStorage.setItem('sh-skills-off', JSON.stringify(cur));
      loadSkills(box);
    });
    list.appendChild(row);
  });
}

// ===== Git: login GitHub + escolher repositório (igual pasta) =====
let currentRepo = null;
async function askGit() {
  const gh = await window.secrethub.githubState();
  if (!gh) {
    iosAlert('Conecter o GitHub',
      'Entra com sua conta do GitHub para IA trabalhar nos seus repositórios. Abre a página, gera o token e cola aqui.',
      [
        { label: 'Abrir GitHub e gerar token', cls: 'bold', fn: async () => {
            await window.secrethub.githubOpenToken(); askGitToken();
          } },
        { label: 'Já tenho o token', fn: () => askGitToken() },
        { label: 'Agora não', cls: 'red' },
      ]);
    return;
  }
  pickRepo(gh);
}
function askGitToken() {
  iosAlert('Cola seu token do GitHub',
    'Ele fica guardado só neste PC e serve para listar e trabalhar nos seus repositórios.',
    [
      { label: 'Conecter', cls: 'bold', fn: async () => {
          const token = document.getElementById('iosKeyInput')?.value.trim();
          if (!token) { toast('Informe o token primeiro.', 'error'); return askGitToken(); }
          const r = await window.secrethub.githubConnect(token);
          if (!r.ok) { toast(r.error, 'error'); return askGitToken(); }
          toast('GitHub conectado: ' + r.login, 'success');
          pickRepo(r);
        } },
      { label: 'Cancelar', cls: 'red' },
    ],
    '<input class="key-input" id="iosKeyInput" style="text-transform:none" placeholder="ghp_…" autocomplete="off" spellcheck="false">');
  setTimeout(() => document.getElementById('iosKeyInput')?.focus(), 60);
}
async function pickRepo(gh) {
  const r = await window.secrethub.githubRepos();
  if (!r.ok) { toast(r.error, 'error'); return; }
  const buttons = r.repos.slice(0, 12).map((repo) => ({
    label: repo.name + (repo.private ? ' · privado' : ''),
    fn: () => {
      currentRepo = repo.name;
      const chip = document.getElementById('folderChip');
      chip.innerHTML = '<span></span><button title="Remover repositório">×</button>';
      chip.querySelector('span').textContent = repo.name;
      chip.hidden = false;
      chip.querySelector('button').addEventListener('click', () => {
        currentRepo = null; chip.hidden = true;
      });
      toast('Repositório ' + repo.name + ' conectado.', 'success');
    },
  }));
  buttons.push({ label: 'Cancelar', cls: 'red' });
  iosAlert('Escolhe o repositório, ' + gh.login,
    'Igual escolher a pasta: a IA trabalha dentro do repositório que você escolher.',
    buttons,
    gh.avatar ? '<img class="login-avatar" src="' + gh.avatar + '" alt="">' : '');
}

// ===== MCP: escolher Roblox Studio ou Blender, esperar abrir, conectar =====
let mcpTool = null;
let mcpTimer = null;
function askMcp() {
  iosAlert('Qual ferramenta você vai usar?',
    'Escolha uma ferramenta e abra o programa no seu computador. A conexão é automática, com as skills correspondentes já carregadas.',
    [
      { label: 'Roblox Studio', cls: 'bold', fn: () => waitMcp('roblox', 'Roblox Studio') },
      { label: 'Blender', cls: 'bold', fn: () => waitMcp('blender', 'Blender') },
      { label: 'Cancelar', cls: 'red' },
    ]);
}
async function waitMcp(tool, label) {
  mcpTool = tool;
  const skills = await window.secrethub.skillsList();
  const pack = skills.filter((s) => s.pack === tool && !skillsOff().includes(s.name));
  iosAlert('Esperando abrir o ' + label + '…',
    'Abra o ' + label + ' e a conexão será feita automaticamente. ' +
    pack.length + ' skills já separadas para ele.',
    [{ label: 'Cancelar', cls: 'red', fn: () => { clearInterval(mcpTimer); mcpTool = null; } }]);
  clearInterval(mcpTimer);
  const check = async () => {
    const r = await window.secrethub.mcpCheck(tool).catch(() => null);
    if (!r?.connected) return;
    clearInterval(mcpTimer);
    document.getElementById('iosOverlay').classList.remove('open');
    const chip = document.getElementById('folderChip');
    chip.innerHTML = '<span></span><button title="Desconectar">×</button>';
    chip.querySelector('span').textContent = label + ' conectado';
    chip.hidden = false;
    chip.querySelector('button').addEventListener('click', () => {
      mcpTool = null; chip.hidden = true; toast(label + ' desconectado.', 'success');
    });
    toast(label + ' conectado, skills carregadas.', 'success');
    if (tool === 'roblox') window.secrethub.mcpConnect().then((r) => {
      if (!r?.ok) toast('Ative o MCP no Studio: Assistant → … → Manage MCP Servers.', 'error');
    });
    document.getElementById('input')?.focus();
  };
  check();
  mcpTimer = setInterval(check, 2000);
}

function skeletonRows(n) {
  return Array.from({ length: n }, () =>
    '<div class="skel-row"><div class="skel skel-avatar"></div>' +
    '<div class="skel-lines"><div class="skel" style="width:55%"></div>' +
    '<div class="skel" style="width:82%"></div></div></div>').join('');
}

// ===== Componentes da IA: perguntas e lista de tarefas =====
function askQuestion(title, text, options, onPick) {
  const el = addCard('<div class="q-card"><h4></h4><p></p><div class="q-opts"></div></div>');
  el.querySelector('h4').textContent = title;
  el.querySelector('p').textContent = text;
  const box = el.querySelector('.q-opts');
  options.forEach((opt) => {
    const b = document.createElement('button');
    b.className = 'q-opt';
    b.innerHTML = '<span class="radio"></span><span><span class="t"></span>' +
      (opt.desc ? '<small></small>' : '') + '</span>';
    b.querySelector('.t').textContent = opt.label;
    if (opt.desc) b.querySelector('small').textContent = opt.desc;
    b.addEventListener('click', () => {
      box.querySelectorAll('.q-opt').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      onPick?.(opt);
    });
    box.appendChild(b);
  });
  const custom = document.createElement('div');
  custom.className = 'q-custom';
  custom.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>' +
    '<input placeholder="Outro: escreva o que você quer…"><button>Enviar</button>';
  const sendCustom = () => {
    const v = custom.querySelector('input').value.trim();
    if (!v) return;
    box.querySelectorAll('.q-opt').forEach((x) => x.classList.remove('on'));
    onPick?.({ label: v, custom: true });
  };
  custom.querySelector('button').addEventListener('click', sendCustom);
  custom.querySelector('input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendCustom();
  });
  box.appendChild(custom);
  return el;
}
function taskList(title, tasks) {
  const el = addCard('<div class="task-card"><h4></h4><div class="task-items"></div></div>');
  el.querySelector('h4').textContent = title;
  const box = el.querySelector('.task-items');
  const items = tasks.map((label) => {
    const row = document.createElement('div');
    row.className = 'task-item';
    row.innerHTML = '<span class="box"></span><span class="label"></span>';
    row.querySelector('.label').textContent = label;
    box.appendChild(row);
    return row;
  });
  const update = () => {};
  return {
    doing(i) { items[i]?.classList.add('doing'); },
    fail(i) { items[i]?.classList.remove('doing'); items[i]?.classList.add('fail');
      items[i].querySelector('.box').innerHTML =
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'; },
    done(i) { items[i]?.classList.remove('doing'); items[i]?.classList.add('done');
      items[i].querySelector('.box').innerHTML =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
      update(); },
  };
}

// ===== Intro + atualização obrigatória =====
(function introAndUpdate() {
  const intro = document.getElementById('intro');
  const video = intro.querySelector('video');
  const closeIntro = () => { intro.classList.add('out'); setTimeout(() => intro.remove(), 700); };
  video.addEventListener('ended', closeIntro);
  video.addEventListener('error', closeIntro);
  setTimeout(closeIntro, 12000);
  const newer = (a, b) => {
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((pa[i]||0) !== (pb[i]||0)) return (pa[i]||0) > (pb[i]||0); }
    return false;
  };
  async function checkUpdate() {
    try {
      const res = await fetch('https://secrethub-bot.onrender.com/api/version');
      pendingImage = null; document.querySelectorAll('.attach-chip').forEach((c) => c.remove());
    const data = await res.json();
      if (!data.ok || !newer(data.version, APP_VERSION)) return;
      const lock = document.getElementById('updateLock');
      if (lock.classList.contains('open')) return;
      lock.innerHTML = '<div class="ios-alert"><div class="body"><h3>Atualização disponível</h3>' +
        '<p>Versão ' + data.version + ' do SecretHub AI. ' + (data.notes || '') +
        ' Para continuar usando, baixe a nova versão.</p></div>' +
        '<div class="btns"><button class="bold" id="updateBtn">Baixar atualização</button></div></div>';
      lock.classList.add('open');
      lock.querySelector('#updateBtn').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true; btn.textContent = 'Baixando atualização…';
        const res = await window.secrethub.updateDownload(data.downloadUrl);
        if (!res?.ok) {
          btn.disabled = false; btn.textContent = 'Baixar atualização';
          toast('Falha no download: ' + (res?.error || 'tente novamente'), 'error');
        } else {
          btn.textContent = 'Abrindo a nova versão…';
        }
      });
    } catch {}
  }
  checkUpdate();
  setInterval(checkUpdate, 15000);
})();

function renderMarkdown(text) {
  const wrap = document.createElement('div');
  wrap.className = 'md';
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  let html = '', inCode = false, codeBuf = [], inList = false;
  for (const line of String(text).split('\n')) {
    if (line.trim().startsWith('```')) {
      if (inCode) { html += '<pre>' + esc(codeBuf.join('\n')) + '</pre>'; codeBuf = []; inCode = false; }
      else inCode = true;
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    const li = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(li[1]) + '</li>'; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    const h = line.match(/^#{1,3}\s+(.*)/);
    if (h) { html += '<h4>' + inline(h[1]) + '</h4>'; continue; }
    if (line.trim()) html += '<p>' + inline(line) + '</p>';
  }
  if (inList) html += '</ul>';
  if (inCode) html += '<pre>' + esc(codeBuf.join('\n')) + '</pre>';
  wrap.innerHTML = html;
  return wrap;
}

// ===== Mega Update: só Studio, chat com cadeado até o MCP conectar =====
let studioConnected = false;
async function studioLockLoop() {
  const lock = document.getElementById('studioLock');
  const status = document.getElementById('studioLockStatus');
  const check = async () => {
    const r = await window.secrethub.mcpCheck('roblox').catch(() => null);
    if (!r?.connected) {
      studioConnected = false; mcpTool = null;
      if (lock) lock.style.display = 'flex';
      if (status) status.textContent = 'Procurando o Studio…';
      return;
    }
    if (status) status.textContent = 'Studio aberto. Conectando ao MCP…';
    const c = await window.secrethub.mcpConnect().catch(() => null);
    if (c?.ok) {
      studioConnected = true; mcpTool = 'roblox';
      if (lock) lock.style.display = 'none';
      const chip = document.getElementById('folderChip');
      chip.innerHTML = '<span>Roblox Studio conectado</span>'; chip.hidden = false;
    } else if (status) status.textContent = 'Ative o MCP: Assistant → … → Manage MCP Servers.';
  };
  check(); setInterval(check, 3000);
}
studioLockLoop();

// ===== Prévia de animação R6/R15 + GIF =====
function showAnimPreview(anim) {
  const el = addCard('<div class="q-card"><h4></h4><canvas width="320" height="240" style="width:100%;border-radius:12px;background:#171717"></canvas>' +
    '<div style="display:flex;gap:8px;margin-top:10px"><button class="q-opt" data-rig="R6">Ver em R6</button>' +
    '<button class="q-opt" data-rig="R15">Ver em R15</button><button class="q-opt" data-gif="1">Baixar GIF</button></div></div>');
  el.querySelector('h4').textContent = anim.name || 'Animação';
  const cv = el.querySelector('canvas'); const ctx = cv.getContext('2d');
  let rig = 'R15';
  const jointsAt = (time) => {
    const kf = anim.keyframes || []; if (!kf.length) return {};
    const dur = anim.duration || 1; let tt = anim.loop === false ? Math.min(time, dur) : time % dur;
    let a = kf[0], b = kf[kf.length - 1];
    for (let i = 0; i < kf.length - 1; i++) if (tt >= kf[i].t && tt <= kf[i + 1].t) { a = kf[i]; b = kf[i + 1]; break; }
    const f = b.t > a.t ? (tt - a.t) / (b.t - a.t) : 0; const out = {};
    for (const k of ['torso','head','armL','armR','legL','legR'])
      out[k] = (a.joints?.[k] || 0) + ((b.joints?.[k] || 0) - (a.joints?.[k] || 0)) * f;
    return out;
  };
  const limb = (x, y, len, deg, w, color) => {
    const a = deg * Math.PI / 180, x2 = x + Math.sin(a) * len, y2 = y + Math.cos(a) * len;
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke(); return [x2, y2];
  };
  const draw = (time) => {
    const j = jointsAt(time); ctx.clearRect(0, 0, 320, 240);
    ctx.fillStyle = '#222'; ctx.fillRect(0, 205, 320, 35);
    const cx = 160, hipY = 140, shY = 92, seg = rig === 'R15' ? 2 : 1;
    const torsoA = (j.torso || 0) * Math.PI / 180;
    const shX = cx + Math.sin(torsoA) * 48, shYy = hipY - Math.cos(torsoA) * 48;
    limb(cx, hipY, 48, 180 + (j.torso || 0), 26, '#3a6ea5');
    ctx.fillStyle = '#f5cd30'; ctx.beginPath();
    ctx.arc(shX + Math.sin((j.head || 0) * Math.PI / 180) * 18, shYy - 22, 17, 0, 7); ctx.fill();
    for (const [deg, dx] of [[j.armL, -20], [j.armR, 20]]) {
      let [x, y] = limb(shX + dx, shYy + 4, 34 / seg + 10, deg || 0, 13, '#f5cd30');
      if (seg === 2) limb(x, y, 26, (deg || 0) * 1.15, 11, '#f5cd30');
    }
    for (const [deg, dx] of [[j.legL, -11], [j.legR, 11]]) {
      let [x, y] = limb(cx + dx, hipY, 36 / seg + 12, deg || 0, 15, '#4b974b');
      if (seg === 2) limb(x, y, 28, (deg || 0) * 0.9, 13, '#4b974b');
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.fillText(rig, 12, 22);
  };
  const t0 = performance.now();
  const tick = () => { if (!document.body.contains(cv)) return; draw((performance.now() - t0) / 1000); requestAnimationFrame(tick); };
  tick();
  el.querySelectorAll('[data-rig]').forEach((b) => b.addEventListener('click', () => {
    rig = b.dataset.rig;
    el.querySelectorAll('[data-rig]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  el.querySelector('[data-rig="R15"]').classList.add('on');
  el.querySelector('[data-gif]').addEventListener('click', async () => {
    toast('Gerando GIF…', 'success');
    const frames = []; const dur = anim.duration || 1;
    for (let i = 0; i < 24; i++) { draw(i / 24 * dur); frames.push(ctx.getImageData(0, 0, 320, 240)); }
    const blob = encodeGif(frames, 320, 240, Math.round(dur * 100 / 24));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = (anim.name || 'animacao') + '-' + rig + '.gif'; a.click();
  });
}
// Encoder GIF mínimo (paleta fixa 3-3-2 + LZW)
function encodeGif(frames, w, h, delayCs) {
  const bytes = [];
  const push = (...b) => bytes.push(...b);
  const str = (s) => { for (const c of s) bytes.push(c.charCodeAt(0)); };
  str('GIF89a'); push(w & 255, w >> 8, h & 255, h >> 8, 0xF7, 0, 0);
  for (let i = 0; i < 256; i++) push((i >> 5) * 36, ((i >> 2) & 7) * 36, (i & 3) * 85);
  push(0x21, 0xFF, 11); str('NETSCAPE2.0'); push(3, 1, 0, 0, 0);
  for (const fr of frames) {
    push(0x21, 0xF9, 4, 0, delayCs & 255, delayCs >> 8, 0, 0);
    push(0x2C, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 8);
    const px = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const r = fr.data[i * 4], g = fr.data[i * 4 + 1], b = fr.data[i * 4 + 2];
      px[i] = ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6);
    }
    // LZW
    let dict = new Map(), next = 258, codeSize = 9;
    const reset = () => { dict = new Map(); for (let i = 0; i < 256; i++) dict.set(String(i), i); next = 258; codeSize = 9; };
    reset();
    let bitBuf = 0, bitLen = 0; const out = [];
    const emit = (code) => { bitBuf |= code << bitLen; bitLen += codeSize;
      while (bitLen >= 8) { out.push(bitBuf & 255); bitBuf >>= 8; bitLen -= 8; } };
    emit(256);
    let cur = String(px[0]);
    for (let i = 1; i < px.length; i++) {
      const k = px[i], joined = cur + ',' + k;
      if (dict.has(joined)) cur = joined;
      else {
        emit(dict.get(cur));
        if (next < 4096) { dict.set(joined, next++); if (next - 1 >= (1 << codeSize) && codeSize < 12) codeSize++; }
        else { emit(256); reset(); }
        cur = String(k);
      }
    }
    emit(dict.get(cur)); emit(257);
    if (bitLen > 0) out.push(bitBuf & 255);
    for (let i = 0; i < out.length; i += 255) { const chunk = out.slice(i, i + 255); push(chunk.length, ...chunk); }
    push(0);
  }
  push(0x3B);
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
