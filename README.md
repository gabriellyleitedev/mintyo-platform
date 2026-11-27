# Treeyo

Controle financeiro simples para o Microempreendedor Individual (MEI): entradas, saídas, contas a pagar e o limite de faturamento do ano, num só lugar.

> **Em construção.** O painel usa a API própria (NestJS + PostgreSQL), com login de verdade: cadastro, código por e-mail, sessão, recuperação de senha, exclusão da conta e bloqueio por senha errada.
>
> **No ar:** https://treeyo.vercel.app (demonstração sem cadastro em [/demo](https://treeyo.vercel.app/demo)). Telas: Visão Geral, Lançamentos, Evolução do Saldo, Resultado (DRE), Fluxo Projetado e o Assistente por voz.

## Stack

**Front-end:** React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query · Framer Motion · Vitest

**Back-end:** Node.js · NestJS 12 · PostgreSQL 18 · Prisma 7 · Vitest + Supertest

**Infra:** monorepo com npm workspaces · Docker Compose (banco local) · GitHub Actions (CI)

## Rodando do zero

Precisa de **Node 26** (veja `.nvmrc`) e **Docker** (Docker Desktop no Windows/Mac).

```bash
git clone https://github.com/gabriellyleitedev/treeyo-dashboard-saas.git
cd treeyo-dashboard-saas
npm ci                                      # instala tudo e gera o cliente do Prisma

docker compose up -d                        # sobe o PostgreSQL na porta 5433
cp apps/api/.env.example apps/api/.env      # configuração local da API (Windows: copy)
npm run db:migrate -w @treeyo/api           # cria as tabelas
npm run db:seed -w @treeyo/api              # dados de exemplo (pode rodar de novo: não duplica)

npm run dev:api                             # API em http://localhost:3000
npm run dev:web                             # site e painel em http://localhost:5173
```

- Painel: http://localhost:5173/entrar com `teste@treeyo.dev` e a senha `treeyo-dev-123` (usuária de exemplo do seed). Contas novas recebem o código de confirmação no terminal da API.
- Documentação da API (Swagger): http://localhost:3000/api/docs
- Ver o banco: `npm run db:studio -w @treeyo/api`

> O banco do Docker usa a porta **5433** para não brigar com um PostgreSQL já instalado no computador (que costuma usar a 5432).

## Scripts

| Comando | O que faz |
|---|---|
| `npm test` | Testes do front e da API (a API precisa do banco ligado e do seed) |
| `npm run lint` | ESLint nos dois apps |
| `npm run build` | Build dos dois apps |
| `npm run db:migrate -w @treeyo/api` | Cria/aplica migrações em desenvolvimento |
| `npm run db:deploy -w @treeyo/api` | Aplica migrações já criadas (CI e produção) |
| `npm run db:seed -w @treeyo/api` | Recria os 2 usuários de exemplo (recusa rodar em produção) |
| `npm run bench:dashboard -w @treeyo/api` | Mede a Visão Geral com 5 mil lançamentos por usuário (meta: p95 < 200 ms) |

## Estrutura

```
apps/
├── web/src/                 # front-end (React)
│   ├── site/                # site público (/), login (/entrar) e cadastro (/criar-conta)
│   ├── pages/               # uma página por rota do painel
│   ├── features/            # componentes de cada tela do painel
│   ├── api/                 # cliente HTTP, TanStack Query e tradução API ↔ telas
│   ├── context/             # estado global (lançamentos vêm da API)
│   ├── domain/              # regras usadas na tela (busca, extrato, cópia de segurança), com testes
│   └── components, utils, styles, types, constants
└── api/
    ├── prisma/              # schema, migrações e seed
    ├── src/
    │   ├── auth/            # guarda global, @Public(), @CurrentUser(), modos dev e jwt
    │   ├── domain/          # dinheiro, datas e cálculos da Visão Geral (sem Nest, com testes)
    │   ├── modules/         # transactions, dashboard, accounts, categories, users, health
    │   ├── config/          # variáveis de ambiente validadas com Zod
    │   └── prisma/          # PrismaService
    ├── test/                # testes e2e contra o banco
    └── bench/               # benchmark da Visão Geral
```

## Decisões e segurança

- **Dados isolados por usuário.** Toda consulta filtra pelo dono; dado de outro usuário responde 404, igual a um que não existe. No banco, o lançamento aponta para banco e categoria pelo par `(id, userId)` (chave estrangeira composta): mesmo com um bug na API, o banco recusa misturar dados de pessoas diferentes. Os testes e2e tentam ler, editar, apagar e restaurar dados de outro usuário.
- **Dinheiro em centavos** (inteiro; `BigInt` no banco), com trava no banco para valor maior que zero.
- **Exclusão lógica** (`deletedAt`): o lançamento some das telas e o "desfazer" funciona; depois de 7 dias sai do banco. Apagar todos e excluir a conta (pede a senha) apagam na hora.
- **Ids gerados no app** (UUID v7, que segue a ordem de cadastro): a tela usa o lançamento antes da resposta da API; a API recusa id repetido.
- **Login:** senha com scrypt; token de acesso JWT de 15 min; refresh token em cookie `httpOnly`, guardado só como hash e trocado a cada uso (reusar um token antigo derruba a sessão inteira). A conta só entra depois de confirmar o e-mail com um código de 6 números (15 min, 3 tentativas, guardado como hash). 3 senhas erradas seguidas bloqueiam o login daquele e-mail por 15 min (a tentativa é contada antes de conferir a senha, então chutes em paralelo não passam de 3); a dona recebe um aviso com código para destravar. O bloqueio vale igual para e-mail sem conta. Cadastro, login e reenvio do código respondem igual exista ou não a conta, e o limite de tentativas nessas rotas é menor. Em desenvolvimento o e-mail aparece no terminal da API; em produção a API não sobe sem um provedor de e-mail.
- **Front só mostra a tela.** Regras, validação de verdade e decisões ficam na API. O token de acesso fica só na memória da página (nunca no `localStorage`); o refresh token, num cookie que o JavaScript não lê. Renovar a sessão é serializado entre abas (Web Locks), senão a troca do refresh token pareceria roubo. Ao sair, ou se outra pessoa entra no mesmo navegador, os dados da anterior são apagados da tela e do navegador.
- **Esqueci a senha:** código por e-mail (no máximo 10 por dia de cada tipo); trocar a senha derruba as sessões abertas. Excluir a conta pede a senha, com o mesmo limite do login.
- **Assistente por voz** (`apps/api/src/modules/assistant`, `apps/web/src/features/assistente`): a IA (Gemini) usa a própria API como ferramentas, sempre com o usuário do login (nunca o que a IA mandar). Ela consulta, abre telas e prepara lançamentos, mas nada é gravado sem a pessoa tocar em Confirmar. O provedor de IA e o de voz são trocáveis por variável de ambiente; sem chave, a rota responde 503. A chave fica só na API.
- **Demonstração** (`apps/web/src/demo`): dados de exemplo na memória da aba, sem chamar a API e sem tocar no que está salvo no navegador. Os cálculos da Visão Geral são os mesmos arquivos da API.
- **Senha:** 8 a 128 caracteres, com maiúscula, minúscula, número e símbolo, sem o próprio nome ou e-mail e fora da lista de senhas comuns. Quem decide é a API; o medidor do cadastro só orienta. O aceite dos Termos fica registrado na conta.
- **Usuário de teste protegido:** `AUTH_MODE=dev` é recusado em produção, o código dele só é carregado nesse modo e a API não sobe se o usuário não existir no banco.
- **Erros num formato só**, sem detalhes internos; Helmet, CORS só para as origens configuradas e limite de pedidos por minuto.
- **Sem CPF e sem celular** por enquanto (minimização de dados, LGPD).
- **Scripts de instalação de dependências desligados** (`allowScripts` no `package.json`): o esbuild e o Prisma funcionam sem eles, e o `@scarf/scarf` só enviaria estatísticas de uso.

### Vulnerabilidades conhecidas

O `npm audit` aponta 3 alertas altos numa só origem: a biblioteca `effect` usada pela ferramenta de linha de comando do Prisma (`prisma` → `@prisma/config`), que lê o arquivo de configuração do Prisma ao gerar o cliente e aplicar migrações. Nenhum dado de usuário passa por ali. A correção sugerida pelo npm seria voltar para o Prisma 6, então o alerta fica registrado até o Prisma publicar a versão corrigida. O CI falha apenas com vulnerabilidade crítica.

## CI

A cada push e pull request, o GitHub Actions instala do zero (`npm ci`), roda a auditoria, o lint, as migrações e o seed num PostgreSQL próprio, todos os testes e o build (`.github/workflows/ci.yml`).

## Publicação (custo zero)

| Parte | Onde | Observação |
|---|---|---|
| Site e painel | Vercel (`apps/web`, `vercel.json`) | Repassa `/api` para a API: para o navegador é o mesmo site, e o cookie de login continua `SameSite=Strict` |
| API | Render, plano grátis (`render.yaml`) | Dorme após 15 min sem uso; o primeiro acesso demora até 1 min. Aplica as migrações ao subir |
| Banco | Neon, PostgreSQL 18 (AWS Ohio, ao lado da API) | `DATABASE_URL` com pooling para a API, `DIRECT_URL` sem pooling para as migrações |
| E-mail | Gmail da Treeyo por um Google Apps Script (`MAIL_PROVIDER=google-script`) | Grátis e sem domínio, por HTTPS (a Render grátis bloqueia SMTP). Até 100 e-mails por dia. Com domínio próprio, trocar para `MAIL_PROVIDER=resend` |

Passo a passo:

1. **Neon:** criar o projeto (só o Postgres ligado) e copiar as duas URLs de conexão (com e sem pooling).
2. **E-mail:** na conta Gmail da Treeyo (verificação em duas etapas ligada), criar um projeto em script.google.com com o código de `apps/api/google-script/enviar-email.gs`, guardar um segredo longo em *Propriedades do script* (`SEGREDO`) e publicar como *App da Web* (executar como a própria conta, acesso: qualquer pessoa). O segredo impede que outra pessoa use o script.
3. **Render:** *New → Blueprint* apontando para este repositório (lê o `render.yaml`). Preencher no painel: `DATABASE_URL`, `DIRECT_URL`, `CORS_ORIGINS` (o endereço do site na Vercel), `MAIL_SCRIPT_URL` (o endereço do App da Web, termina em `/exec`) e `MAIL_SCRIPT_SECRET` (o mesmo segredo do script). O `JWT_SECRET` é gerado pela própria Render.
4. **Vercel:** *Root Directory* = `apps/web`. Se a Render der outro endereço que não `treeyo-api.onrender.com`, ajustar o `apps/web/vercel.json`.
5. Conferir `https://<site>.vercel.app/api/v1/health`, criar uma conta e receber o código.
6. `.github/workflows/manter-api-acordada.yml` chama a API a cada 10 min para ela não dormir (a Render grátis dorme após 15 min sem uso).

`TRUST_PROXY=2` (Vercel e Render na frente da API) faz o limite de tentativas usar o IP de quem acessa, e não o do proxy. Segredos nunca vão para o Git nem para o front: ficam só no painel da Render.
