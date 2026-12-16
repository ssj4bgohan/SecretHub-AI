// SecretHub AI — sidebar esquerda, chat no meio, painel na direita.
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
  if (!first) { reply(); return; }
  const item = document.createElement('div');
  item.className = 'chat-item on';
  item.textContent = text.slice(0, 34);
  history.querySelectorAll('.chat-item').forEach((i) => i.classList.remove('on'));
  history.prepend(item);
  reply();
}
function reply() {
  const typing = addMsg('ai', '');
  const t0 = Date.now();
  typing.innerHTML = '<div class="thought"><span class="lattice">' + '<i></i>'.repeat(9) +
    '</span><span class="shiny">Pensando…</span></div>';
  // TODO: ligar no backend/modelo do SecretHub AI.
  setTimeout(() => {
    const secs = ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',');
    typing.innerHTML = '<div class="thought">Pensou por ' + secs + 's</div>';
    typing.appendChild(document.createTextNode(

      'Recebi! O cérebro do SecretHub AI ainda está sendo ligado — em breve respondo de verdade, ' +
      'com acesso às suas pastas, MCPs, GitHub e, com sua autorização, ao seu computador.'));
    document.getElementById('messages').scrollTop = 1e9;
  }, 900);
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
  document.querySelectorAll('.mode-item').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
  input.placeholder = placeholders[b.dataset.mode] || placeholders.Chat;
  input.focus();
}));
document.getElementById('winMin').addEventListener('click', () => window.secrethub.minimize());
document.getElementById('winMax').addEventListener('click', () => window.secrethub.maximize());
document.getElementById('winClose').addEventListener('click', () => window.secrethub.close());

const placeholders = {
  Chat: 'Como posso ajudar você hoje?',
  Pastas: 'O que a IA deve fazer na sua pasta?',
  MCP: 'Qual ferramenta MCP devo usar?',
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
    gate.innerHTML = '<b>Permitido.</b><p>O Control ainda está sendo ligado — em breve executo isso de verdade.</p>';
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

function modeNow() { return document.querySelector('.mode-item.on')?.dataset.mode || 'Chat'; }
function startChat() {
  if (!started) { wrap.innerHTML = ''; started = true; document.getElementById('main').classList.remove('empty'); }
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


function iosAlert(title, text, buttons) {
  const overlay = document.getElementById('iosOverlay');
  const box = document.getElementById('iosAlert');
  box.innerHTML = `<div class="body"><h3>${title}</h3><p>${text}</p></div>
    <div class="btns">${buttons.map((b, i) =>
      `<button data-i="${i}" class="${b.cls || ''}">${b.label}</button>`).join('')}</div>`;
  overlay.classList.add('open');
  box.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
    overlay.classList.remove('open');
    buttons[Number(btn.dataset.i)].fn?.();
  }));
}

// Pastas: pede pra colocar uma pasta
async function askFolder() {
  iosAlert('Adicionar pasta',
    'Escolha a pasta que a IA vai analisar, editar e organizar.',
    [
      { label: 'Escolher pasta', cls: 'bold', fn: async () => {
          const res = await window.secrethub.pickFolder();
          if (!res) return;
          currentFolder = res.dir;
          const chip = document.getElementById('folderChip');
          const folderName = res.dir.split(/[\\/]/).filter(Boolean).pop() || res.dir;
          chip.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>' +
            '<span></span><button title="Remover pasta"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
          chip.querySelector('span').textContent = folderName;
          chip.hidden = false;
          chip.querySelector('button').addEventListener('click', () => {
            currentFolder = null; chip.hidden = true;
          });
          const items = res.entries.map((e) =>
            `<li>${e.dir ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c9c9c4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9a9a94" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>'} ${e.name.replace(/</g, '&lt;')}</li>`).join('');
          addCard(`<div class="folder-card"><b>Pasta conectada</b>
            <div class="path">${res.dir.replace(/</g, '&lt;')} · ${res.entries.length} itens</div>
            <ul>${items || '<li>(vazia)</li>'}</ul></div>`);
        } },
      { label: 'Cancelar' },
    ]);
}

// Control: card iOS de sessão
function askControlSession(then) {
  if (controlSession) return then();
  iosAlert('Permitir o Control nesta sessão?',
    'Aceitando a sessão toda, o Control pode agir no seu computador sem supervisão até você fechar o app. ' +
    'Você fala pelo microfone, ele executa em segundo plano e responde digitando na sua tela.',
    [
      { label: 'Aceitar sessão toda', cls: 'bold', fn: () => { controlSession = true; startControlMic(); then(); } },
      { label: 'Só desta vez', fn: () => { startControlMic(); then(); } },
      { label: 'Não permitir', cls: 'destructive' },
    ]);
}

function runControl(text) {
  // comandos de texto da resposta
  const low = text.toLowerCase();
  if (/aumenta.*texto|texto maior/.test(low)) controlTextSize = Math.min(34, controlTextSize + 4);
  if (/diminui.*texto|texto menor/.test(low)) controlTextSize = Math.max(12, controlTextSize - 4);
  const reply = 'Recebido: “' + text + '”. O cérebro do Control ainda está sendo ligado — ' +
    'por enquanto mostro meu cursor e respondo aqui na tela.';
  window.secrethub.controlCursor({ x: 0.3, y: 0.4 });
  setTimeout(() => window.secrethub.controlCursor({ x: 0.62, y: 0.55, msg: reply, size: controlTextSize }), 900);
  addMsg('ai', reply);
}

// troca de modo dispara a funcionalidade
document.querySelectorAll('.mode-item').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.mode === 'Pastas' && !currentFolder) askFolder();
  if (b.dataset.mode === 'Control') askControlSession(() => {});
  if (b.dataset.mode === 'MCP') addCard(`<div class="folder-card"><b>MCPs</b>
    <div class="path">Conecte ferramentas como Roblox Studio e Blender. A ligação dos MCPs está sendo feita.</div></div>`);
  if (b.dataset.mode === 'Git') addCard(`<div class="folder-card"><b>SecretHub Code</b>
    <div class="path">Conecte seu GitHub para a IA trabalhar nos repositórios. A ligação está sendo feita.</div></div>`);
}));

// enviar no Control / Pastas
const _submit2 = submit;
submit = function () {
  const mode = modeNow();
  if (mode === 'Control' && input.value.trim()) {
    const text = input.value.trim(); input.value = ''; refresh();
    addMsg('user', text);
    askControlSession(() => runControl(text));
    return;
  }
  if (mode === 'Pastas' && input.value.trim() && !currentFolder) {
    input.value = ''; refresh(); askFolder(); return;
  }
  _submit2();
};

// microfone: fala e o Control faz (Web Speech, quando disponível)
const micBtn = document.getElementById('micBtn');
micBtn.addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    addCard('<div class="folder-card"><b>Microfone</b><div class="path">O reconhecimento de voz não está disponível neste app ainda. Digite o comando por enquanto.</div></div>');
    return;
  }
  const rec = new SR();
  rec.lang = 'pt-BR';
  rec.interimResults = false;
  micBtn.classList.add('listening');
  rec.onresult = (e) => {
    const text = e.results[0][0].transcript;
    addMsg('user', text);
    askControlSession(() => runControl(text));
  };
  rec.onend = () => micBtn.classList.remove('listening');
  rec.onerror = () => micBtn.classList.remove('listening');
  rec.start();
});

// Control: mic liga ao aceitar, flutuante pra desativar
let controlRec = null;
function startControlMic() {
  window.secrethub.controlMic(true);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  if (controlRec) return;
  const rec = new SR();
  rec.lang = 'pt-BR';
  rec.continuous = true;
  rec.interimResults = false;
  controlRec = rec;
  rec.onresult = (e) => {
    const text = e.results[e.results.length - 1][0].transcript.trim();
    if (text) { addMsg('user', text); runControl(text); }
  };
  rec.onend = () => { if (controlRec === rec) { try { rec.start(); } catch {} } };
  rec.onerror = () => {};
  try { rec.start(); } catch {}
}
function stopControlMic() {
  const rec = controlRec;
  controlRec = null;
  try { rec?.stop(); } catch {}
  window.secrethub.controlMic(false);
  window.secrethub.controlHide();
}
window.secrethub.onMicOff(() => stopControlMic());

// Botão + funcional
const plusMenu = document.getElementById('plusMenu');
document.getElementById('plusBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  plusMenu.classList.toggle('open');
});
document.addEventListener('click', (e) => {
  if (!plusMenu.contains(e.target)) plusMenu.classList.remove('open');
});
plusMenu.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', async () => {
  plusMenu.classList.remove('open');
  if (b.dataset.plus === 'folder') askFolder();
  if (b.dataset.plus === 'mention') {
    input.value += (input.value && !input.value.endsWith(' ') ? ' ' : '') + '@';
    input.focus();
    mentionDeck.classList.add('open');
  }
  if (b.dataset.plus === 'files') {
    const names = await window.secrethub.pickFiles();
    names.forEach((name) => {
      const chip = document.createElement('span');
      chip.className = 'file-chip';
      chip.textContent = name;
      document.getElementById('folderChip').after(chip);
    });
  }
}));
