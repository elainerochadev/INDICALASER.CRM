# IndicaLaser CRM: diretrizes do projeto

CRM web para clínicas de depilação a laser, focado em indicação (Member Get Member) em cabine.

## Comandos
- `npm start`: servidor local em http://localhost:8000 (requer Python 3)
- `npm test`: testes com `node --test`

## Stack
JavaScript puro com módulos ES. Sem framework, sem build e sem dependências externas.

## Estrutura
```
index.html                     página de entrada
src/app.js                     orquestração de eventos
src/ui/render.js               KPIs, ranking, tabela e opções
src/domain/referralRules.js    regras de negócio puras (sem DOM nem storage)
src/domain/whatsappImport.js   leitura de conversa exportada
src/state/store.js             persistência, CRUD, CSV e backup
tests/                         um arquivo de teste por área
build.py                       gera a versão em arquivo único
```

## Dados (chave `indicacoes:v1` no localStorage)
- Aplicadora: `id`, `nome`
- Indicação: `id`, `aplicadoraId`, `cliente` (a pessoa indicada), `telefone`, `indicadora`, `telefoneIndicadora`, `consentimento`, `data` (AAAA-MM-DD), `status`, `observacoes`

## Regras de negócio
- LGPD: consentimento explícito no cadastro.
- Nenhuma mensagem automática: só link wa.me para revisão humana.
- Com pacote fechado, a indicadora não muda.
- Toda indicação criada começa em `Novo`.
- Transições:
  - Novo → Em Contato, Perdido
  - Em Contato → Agendado, Perdido
  - Agendado → Fechou Pacote, Em Contato, Perdido
  - Perdido → Em Contato
  - Fechou Pacote é final
- Benefício da indicadora: `Liberado` só em `Fechou Pacote`; `Não elegível` em `Perdido`; `Pendente` nos demais. É calculado, nunca gravado.
- Telefone: celular brasileiro (DDD válido + 9 dígitos começando em 9).
- Não excluir aplicadora que tenha indicações.
- Taxa de conversão = convertidos / total × 100, com uma casa decimal.
- Ranking: convertidos, taxa, total e nome.

## Retornos
- Coleção separada das indicações (não entra nos KPIs).
- A conversa é lida no navegador; só são guardados nome, telefone, data sugerida, áreas e o texto completo nas anotações (dado sensível).

## Convenções
- Código, mensagens e interface em português do Brasil.
- Regras ficam em `src/domain`; a tela não acessa o localStorage diretamente.
- Exibir texto digitado com `textContent`, nunca `innerHTML`.
- CSV: UTF-8 com BOM, separador `;`, CRLF e proteção contra fórmulas.
- Restauração de backup valida tudo antes de gravar.
- Dados corrompidos nunca são apagados automaticamente.
- Ao mudar o formato dos dados, manter a leitura de backups antigos.
- Usar apenas dados fictícios em testes e demonstração; não versionar backups ou CSVs com dados de clientes.
- Rodar `npm test` antes de concluir qualquer alteração.

