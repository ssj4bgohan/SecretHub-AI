// SecretHub AI — sidebar esquerda, chat no meio, painel na direita.
const wrap = document.getElementById('wrap');
const input = document.getElementById('input');
const send = document.getElementById('send');
const history = document.getElementById('history');
let started = false;

function emptyState() {
  wrap.innerHTML = `
    <div class="empty">
      <img src="assets/logo.png" alt="SecretHub">
      <h2>Olá, como podemos te ajudar?</h2>
      <p>Gerencie pastas, conecte MCPs do Roblox Studio e Blender, trabalhe nos seus
      repositórios do GitHub e deixe a IA agir no seu computador — sempre com a sua autorização.</p>
      <div class="suggestions">
        <button class="sug"><b>Pastas</b>Analise os arquivos da minha pasta do projeto</button>
        <button class="sug"><b>MCP</b>Conecte no Roblox Studio e liste as ferramentas</button>
        <button class="sug"><b>SecretHub Code</b>Revise meu repositório no GitHub</button>
        <button class="sug"><b>Control</b>Abra o Bloco de Notas pra mim</button>
      </div>
    </div>`;
  wrap.querySelectorAll('.sug').forEach((b) => b.addEventListener('click', () => {
    input.value = b.childNodes[1].textContent.trim();
    refresh(); submit();
  }));
}

function addMsg(role, text) {
  if (!started) { wrap.innerHTML = ''; started = true; }
  const el = document.createElement('div');
  el.className = 'msg ' + role;
  el.innerHTML = role === 'ai'
    ? '<div class="who"><img src="assets/logo.png"></div><div class="bubble"></div>'
    : '<div class="who">Eu</div><div class="bubble"></div>';
  el.querySelector('.bubble').textContent = text;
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
  addMsg('user', text);
  const item = document.createElement('div');
  item.className = 'chat-item on';
  item.textContent = text.slice(0, 34);
  history.querySelectorAll('.chat-item').forEach((i) => i.classList.remove('on'));
  history.prepend(item);
  const typing = addMsg('ai', '');
  typing.querySelector('.bubble').innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
  // TODO: ligar no backend/modelo do SecretHub AI.
  setTimeout(() => {
    typing.querySelector('.bubble').textContent =
      'Recebi! O cérebro do SecretHub AI ainda está sendo ligado — em breve respondo de verdade, ' +
      'com acesso às suas pastas, MCPs, GitHub e, com sua autorização, ao seu computador.';
    document.getElementById('messages').scrollTop = 1e9;
  }, 900);
}

input.addEventListener('input', refresh);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
});
send.addEventListener('click', submit);
document.getElementById('newChat').addEventListener('click', () => {
  started = false; emptyState(); input.focus();
});
document.querySelectorAll('.nav-item').forEach((el) => el.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('on'));
  el.classList.add('on');
}));
emptyState();
