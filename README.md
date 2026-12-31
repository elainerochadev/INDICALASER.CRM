# IndicaLaser CRM

CRM web para indicações (Member Get Member) em clínicas de depilação a laser.

## Rodar
    npm start      # http://localhost:8000 (requer Python 3)
    npm test       # requer Node.js 20 ou mais novo
    python3 build.py   # opcional: gera IndicaLaser.html, que abre com duplo clique

## Estrutura
- `src/domain/referralRules.js`: regras de negócio
- `src/state/store.js`: persistência, CRUD, CSV e backup
- `src/ui/render.js`: interface
- `src/app.js`: eventos
- `tests/`: testes com o Node test runner

## Privacidade
Os dados ficam no navegador de cada aparelho. Nunca envie CSVs, backups ou dados reais de clientes ao repositório.
