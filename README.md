# Treeyo

Controle financeiro simples para o Microempreendedor Individual (MEI): entradas, saídas, contas a pagar e o limite de faturamento do ano, num só lugar.

> **Em construção.** Hoje é só o front-end (site, login e painel); os dados ficam salvos no navegador. A próxima etapa é a API.

## Stack

**Front-end:** React 19 · TypeScript · Vite · Tailwind CSS v4 · Framer Motion · Vitest

**Back-end (próxima etapa):** Node.js · NestJS · PostgreSQL · Prisma

## Rodando

Monorepo com npm workspaces: `apps/web` (front-end) e `apps/api` (back-end).

```bash
npm install
npm run dev:web  # front-end em desenvolvimento
npm test         # testes de todos os apps
npm run build    # build de todos os apps
```

O painel usa a API: com o Docker ligado, `docker compose up -d`, `npm run db:migrate -w @treeyo/api` e `npm run db:seed -w @treeyo/api` (dados de exemplo), depois `npm run dev:api` e `npm run dev:web`.

## Estrutura

```
apps/web/src/
├── site/         # site público (/), login (/entrar) e cadastro (/criar-conta)
├── pages/        # uma página por rota do painel
├── features/     # componentes de cada tela do painel
├── components/   # layout e componentes compartilhados
├── domain/       # regras de negócio (dinheiro, datas, resumo), com testes
├── context/      # estado global
├── constants/    # rotas e dados fixos
├── types/        # tipos compartilhados
├── utils/        # funções utilitárias (formatação, storage, imagem)
├── styles/       # CSS global e temas
└── dev/          # ferramentas só de desenvolvimento (modo demo)
```

Imports usam o alias `@/` para `src/`.
