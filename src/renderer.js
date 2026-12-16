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
  wrap.innerHTML = `<div class="empty"><h2><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#a855f7" stroke-width="2.6" stroke-linecap="round" style="vertical-align:-4px"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/></svg> ${words}</h2></div>`;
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

document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#modes button').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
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
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => {
  input.placeholder = placeholders[b.dataset.mode] || placeholders.Chat;
  input.focus();
}));

const modesEl = document.getElementById('modes');
const thumb = modesEl.querySelector('.thumb');
function moveThumb(btn) {
  thumb.style.left = btn.offsetLeft + 'px';
  thumb.style.width = btn.offsetWidth + 'px';
}
requestAnimationFrame(() => moveThumb(modesEl.querySelector('button.on')));
modesEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => moveThumb(b)));
window.addEventListener('resize', () => moveThumb(modesEl.querySelector('button.on')));
const box = document.querySelector('.composer-box');
box.addEventListener('pointermove', (e) => {
  const r = box.getBoundingClientRect();
  box.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
  box.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
});

const modelMenu = document.getElementById('modelMenu');
document.getElementById('modelBtn').addEventListener('click', (e) => {
  e.stopPropagation(); modelMenu.classList.toggle('open');
});
document.addEventListener('click', (e) => {
  if (!modelMenu.contains(e.target)) modelMenu.classList.remove('open');
});
modelMenu.querySelectorAll('.mm-item').forEach((b) => b.addEventListener('click', () => {
  modelMenu.querySelectorAll('.mm-item').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
  document.getElementById('modelName').textContent = b.dataset.model;
}));
modelMenu.querySelectorAll('.mm-efforts button').forEach((b) => b.addEventListener('click', () => {
  modelMenu.querySelectorAll('.mm-efforts button').forEach((i) => i.classList.remove('on'));
  b.classList.add('on');
  document.getElementById('modelEffort').textContent = b.dataset.effort;
}));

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
  const mode = document.querySelector('#modes button.on')?.dataset.mode;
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
