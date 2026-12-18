# SecretHub AI — guia para IAs e desenvolvedores

> Este arquivo é a fonte da verdade do projeto. Qualquer IA (Claude, GPT, Gemini, Cursor, Copilot etc.) que for trabalhar neste repositório deve ler este arquivo inteiro antes de escrever código.

## O que é o SecretHub AI

Aplicativo de desktop (Windows) em **Electron**, feito principalmente para **desenvolvedores**. É uma IA própria — **não** é um modificador do Claude nem de nenhum outro app de terceiro. O SecretHub antigo (switch que mudava o Claude Desktop) foi descontinuado; este repositório é a nova fase.

- Preço de aquisição planejado: **R$ 10,00** + planos de utilização (a API/modelos geram custo, então haverá limites por plano).
- Dono do projeto: Gohan (GitHub: ssj4bgohan). Tratar como **dono** (masculino).
- Idioma do produto e da comunicação: **português (pt-BR)**.
- Visual: escuro, roxo/preto (identidade SecretHub), limpo e premium, estilo iOS, sem "cara de IA" genérica. Componentes de verdade (ex.: React Bits) são bem-vindos.

## Funcionalidades planejadas

### 1. Gerenciamento de pastas
O usuário adiciona uma pasta ao aplicativo e a IA pode **analisar, editar, criar e organizar arquivos** diretamente nela. Toda escrita em arquivo deve ser visível para o usuário (diff/confirmação quando fizer sentido) e nunca apagar nada sem autorização explícita.

### 2. Integração com MCPs
Conexão com servidores **MCP** (Model Context Protocol) de ferramentas como **Roblox Studio**, **Blender** e outras. A arquitetura deve tratar MCP como cliente genérico: listar ferramentas do servidor, chamar com argumentos validados e mostrar o resultado ao usuário.

### 3. SecretHub Code
Conectar a conta do **GitHub** do usuário para a IA **analisar repositórios, editar arquivos e trabalhar diretamente nos projetos** (ler código, propor/commits via API ou clone local, abrir PR). Tokens do usuário nunca vão hardcoded nem commitados; usar OAuth/fluxo seguro e armazenamento local protegido.

### 4. SecretHub Control
A IA pode **interagir com o computador do usuário**: visualizar a tela (screenshot/stream com permissão), entender o que está acontecendo e executar tarefas — abrir aplicativos, navegar pelo sistema e fazer alterações — **sempre com autorização do usuário**. Nenhuma ação no sistema sem consentimento claro; ações destrutivas exigem confirmação explícita.

## Arquitetura

- **Electron** (main + preload + renderer). Renderer sem Node direto: tudo via `contextBridge`/IPC no preload.
- Estrutura atual:
  - `src/main.js` — processo principal, janela, IPC.
  - `src/preload.js` — ponte segura renderer ↔ main.
  - `src/index.html` — interface.
  - `src/renderer.js` — lógica da interface.
- Segredos (chaves de API, tokens) **nunca** no código do app distribuído nem no repositório. Chamadas a modelos devem passar por backend próprio quando houver cobrança/planos.
- Build Windows: `npm run dist` (electron-builder, portable). O entregável é um `.exe` único.

## Regras para quem for codar aqui

1. Não reintroduzir nada do SecretHub antigo (gateway local pro Claude, switch de perfil, etc.).
2. Não hardcodar nome/dados do dono como placeholder para usuários públicos.
3. Não expor campos de configuração interna (chave de API, client ID) na interface do usuário.
4. Toda funcionalidade nova: deixar claro o que está pronto, o que é simulação e o que falta testar no PC do usuário.
5. Respeitar autorização do usuário em qualquer ação em arquivos, GitHub, MCP ou sistema (SecretHub Control).
6. Commits pequenos e descritivos; README atualizado quando algo visível mudar.

## Estado atual

Esqueleto inicial do app Electron (janela + interface base). As funcionalidades acima ainda serão implementadas por fases: pastas → MCP → SecretHub Code → SecretHub Control.
- Interface estilo Claude: sidebar só com Criar e Procurar, "Conversas e tarefas" e usuário embaixo; modos Chat · Pastas · MCP · Git · Control na caixa de texto (placeholder muda por modo).
- 2026-12-16 ~01:48: corrigido no código-fonte (ainda NÃO rebuildado/entregue) — caixa de texto sobe pra logo abaixo da saudação na tela inicial, igual ao Claude, e desce pro rodapé depois da primeira mensagem; ícone de Procurar virou SVG; segunda mensagem na mesma conversa não duplica item no histórico. Preview conferido em `~/workspace/your_files/secrethub-ai-preview.png`. O zip entregue ao Gohan às 01:40 ainda é a versão anterior (caixa no rodapé). Rebuild portable falhou 3x no ambiente de fundo (arquivo .nsis.7z truncado, provável restrição de rede do preparo) — rebuildar na conversa principal e entregar como substituto único, mandando ignorar o zip anterior.
