# Mintyo

O financeiro de microempresas e pequenas empresas (ME e EPP), cuidado por IA: a Mintyo organiza as entradas e saídas, explica o porquê dos números, sugere o que fazer e prepara as ações para a pessoa aprovar.

> Site, painel e API próprios, com login de verdade (cadastro, código por e-mail, sessão, recuperação de senha, exclusão da conta e bloqueio por senha errada), importação de extrato bancário e uma assistente de IA, por texto e por voz, que usa a própria API como ferramenta.
>
> **No ar:** https://mintyo.vercel.app. **Experimente sem cadastro:** [/demo](https://mintyo.vercel.app/demo), com dados de exemplo, um tour pelo painel e a Mint (a assistente) respondendo, por texto ou voz. O cadastro público está fechado em produção porque o projeto é de portfólio; o código dele continua completo e testado. Telas: Visão Geral (saldo, gráfico, números do mês e o que fazer agora), Movimentações (com importação de extrato OFX), Contas (a receber, a pagar, clientes e fornecedores), Caixa (evolução do saldo e próximos meses), Resultado (DRE, com PDF para o contador), Configurações e a Assistente.

## Telas

Capturas da demonstração (dados de exemplo).

![Visão Geral: saldo, previsão e o que fazer agora](docs/telas/visao-geral.jpg)

| Caixa | Lucro (DRE) |
|---|---|
| ![Evolução do saldo e reserva](docs/telas/caixa.jpg) | ![Lucro do mês e o que mudou](docs/telas/lucro.jpg) |

## O que este projeto mostra

Um produto completo, do banco de dados à tela, construído com as práticas de engenharia de software de um time de produto:

| Área | Como aparece aqui |
|---|---|
| **Arquitetura** | Monorepo (npm workspaces) com front-end e API separados. Na API, regra de negócio pura em `domain/` (sem framework, testada isoladamente), módulos Nest por assunto e acesso a dados só pelo Prisma |
| **API** | REST versionada (`/api/v1`), validação de entrada com DTOs, erros num formato único e documentação OpenAPI (Swagger) gerada do código |
| **Banco de dados** | PostgreSQL 18 com Prisma: 20 migrações versionadas, chaves estrangeiras compostas para isolar os dados de cada cliente, travas no próprio banco e dinheiro em centavos (`BigInt`) |
| **Containers** | Docker Compose sobe o PostgreSQL local com um comando, com health check, igual ao do CI |
| **Testes** | 47 arquivos de teste na API (520 testes, unitários + e2e com Supertest contra um banco real) e 28 no front (275 testes, Vitest). Os e2e tentam ler e alterar dados de outro usuário para provar o isolamento |
| **CI** | GitHub Actions a cada push: instala do zero, audita dependências, roda lint, aplica as migrações num PostgreSQL próprio, roda todos os testes e o build |
| **Segurança** | Senha com scrypt, JWT de 15 min, refresh token rotativo em cookie `httpOnly` com detecção de reuso, bloqueio após 3 senhas erradas, verificações de senha em fila (cada scrypt usa 128 MB, e a fila impede que logins simultâneos estourem a memória), limite de pedidos, Helmet, CORS fechado e LGPD (minimização de dados, exportar e excluir a conta) |
| **App instalável (PWA)** | O mesmo site instala no computador, no Android e no iPhone (manifesto e service worker), abre direto no painel e recebe notificações push (Web Push com chaves VAPID, sem serviço pago). Aparelhos guardam só o endereço de entrega, que o servidor aceita apenas dos serviços de push dos navegadores |
| **Avisos automáticos** | De hora em hora a API traz o movimento novo do banco e avisa no aparelho (entrada, compra, saída), e uma vez por dia resume as contas de hoje e em atraso. Sem cobrança, sem WhatsApp |
| **Desempenho** | Benchmark da Visão Geral com 5 mil lançamentos por usuário, com meta de p95 abaixo de 200 ms (`bench/dashboard.ts`) |
| **Importação de extrato** | Lê arquivo OFX do banco, mostra uma prévia (novo, já importado ou parece repetido) e só grava depois da pessoa confirmar, numa transação, sem apagar nada. Cada movimento tem identificador próprio, então importar o mesmo arquivo duas vezes não duplica. Funciona sem Open Finance e sem pagar integração |
| **Banco conectado e dinheiro pessoal** | Leitura automática do Itaú e do Nubank (conta e cartão de crédito, com as parcelas futuras) pelo Pluggy, só para o dono da conta, com prévia antes de gravar e sem duplicar ao repetir. Transferências entre contas próprias, investimentos e pagamento de fatura movem o saldo sem virar receita nem despesa. A compra no cartão não tira dinheiro da conta: o saldo é só o das contas, e a fatura em aberto aparece como uma conta a pagar, com o valor que o banco informa. A pessoa escolhe usar para **Empresa** ou **Pessoal** (CPF): no pessoal some cobrança, cliente e fornecedor, o resultado vira "Evolução" e a assistente fala de gastos, fatura e sobra do mês. Um seletor fixo filtra tudo por conta (Itaú, Nubank, cartão ou todas) |
| **IA** | Assistente (Gemini) com *tool calling*: consulta a API sempre com o usuário do login, e nada é gravado sem a aprovação da pessoa. Ela também conversa de outros assuntos, sem bajular, e usa o ramo e a cidade do negócio só se a pessoa preencheu. Pesquisa na internet (Tavily) com links só de sites confiáveis, para comparar preços e achar alternativas, cruzando com o saldo e a previsão da pessoa. Voz ao vivo (Gemini Live): o navegador conversa direto com o provedor usando uma chave de uso único criada pela API, travada no modelo, nas instruções e nas ferramentas |
| **Deploy** | Front na Vercel, API na Render (Blueprint em `render.yaml`), banco no Neon e migrações aplicadas automaticamente ao subir |

## Stack

**Front-end:** React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query · Framer Motion · Vitest

**Back-end:** Node.js · NestJS 12 · PostgreSQL 18 · Prisma 7 · Zod · Vitest + Supertest

**Infra:** Docker Compose · GitHub Actions · Vercel · Render · Neon

## Rodando do zero

Precisa de **Node 26** (veja `.nvmrc`) e **Docker** (Docker Desktop no Windows/Mac).

```bash
git clone https://github.com/gabriellyleitedev/mintyo-platform.git
cd mintyo-platform
npm ci                                      # instala tudo e gera o cliente do Prisma

docker compose up -d                        # sobe o PostgreSQL na porta 5433
cp apps/api/.env.example apps/api/.env      # configuração local da API (Windows: copy)
npm run db:migrate -w @mintyo/api           # cria as tabelas
npm run db:seed -w @mintyo/api              # dados de exemplo (pode rodar de novo: não duplica)

npm run dev:api                             # API em http://localhost:3000
npm run dev:web                             # site e painel em http://localhost:5173
```

- Painel: http://localhost:5173/entrar com `teste@mintyo.dev` e a senha `mintyo-dev-123` (usuária de exemplo do seed). Contas novas recebem o código de confirmação no terminal da API.
- Documentação da API (Swagger): http://localhost:3000/api/docs
- Ver o banco: `npm run db:studio -w @mintyo/api`

> O banco do Docker usa a porta **5433** para não brigar com um PostgreSQL já instalado no computador (que costuma usar a 5432).

## Scripts

| Comando | O que faz |
|---|---|
| `npm test` | Testes do front e da API (a API precisa do banco ligado e do seed) |
| `npm run lint` | ESLint nos dois apps |
| `npm run build` | Build dos dois apps |
| `npm run db:migrate -w @mintyo/api` | Cria/aplica migrações em desenvolvimento |
| `npm run db:deploy -w @mintyo/api` | Aplica migrações já criadas (CI e produção) |
| `npm run db:seed -w @mintyo/api` | Recria os 2 usuários de exemplo (recusa rodar em produção) |
| `npm run bench:dashboard -w @mintyo/api` | Mede a Visão Geral com 5 mil lançamentos por usuário (meta: p95 < 200 ms) |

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
│   ├── demo/                # servidor de mentira da demonstração (sem rede)
│   └── components, utils, styles, types, constants
└── api/
    ├── prisma/              # schema, migrações e seed
    ├── src/
    │   ├── auth/            # guarda global, @Public(), @CurrentUser(), modos dev e jwt
    │   ├── domain/          # dinheiro, datas, Visão Geral, DRE e fluxo projetado (sem Nest, com testes)
    │   ├── modules/         # transactions, imports, dashboard, accounts, categories, contacts, charges, users, assistant, whatsapp, cleanup, health
    │   ├── mail/            # e-mails (Gmail por Apps Script, Gmail SMTP ou Resend)
    │   ├── config/          # variáveis de ambiente validadas com Zod
    │   └── prisma/          # PrismaService
    ├── test/                # testes e2e contra o banco
    └── bench/               # benchmark da Visão Geral
```

## Decisões e segurança

- **Dados isolados por cliente.** Toda consulta filtra pelo dono; dado de outro usuário responde 404, igual a um que não existe. No banco, o lançamento aponta para banco e categoria pelo par `(id, userId)` (chave estrangeira composta): mesmo com um bug na API, o banco recusa misturar dados de pessoas diferentes.
- **Dinheiro em centavos** (inteiro; `BigInt` no banco), com trava no banco para valor maior que zero.
- **Exclusão lógica** (`deletedAt`): o lançamento some das telas e o "desfazer" funciona; depois de 7 dias sai do banco. Apagar todos e excluir a conta (pede a senha) apagam na hora.
- **Ids gerados no app** (UUID v7, que segue a ordem de cadastro): a tela usa o lançamento antes da resposta da API; a API recusa id repetido.
- **Login:** senha com scrypt; token de acesso JWT de 15 min; refresh token em cookie `httpOnly`, guardado só como hash e trocado a cada uso (reusar um token antigo derruba a sessão inteira). A conta só entra depois de confirmar o e-mail com um código de 6 números (15 min, 3 tentativas, guardado como hash). 3 senhas erradas seguidas bloqueiam o login daquele e-mail por 15 min, contando a tentativa antes de conferir a senha (chutes em paralelo não passam de 3). Cadastro, login e reenvio do código respondem igual exista ou não a conta.
- **Front só mostra a tela.** Regras e validação de verdade ficam na API. O token de acesso fica só na memória da página (nunca no `localStorage`); renovar a sessão é serializado entre abas (Web Locks). Ao sair, os dados são apagados da tela e do navegador.
- **Assistente de IA** (`apps/api/src/modules/assistant`, `apps/web/src/features/assistente`): a IA usa a própria API como ferramentas, sempre com o usuário do login (nunca o que a IA mandar). Ela consulta, abre telas e prepara lançamentos, mas nada é gravado sem a pessoa confirmar. Provedor de IA e de voz trocáveis por variável de ambiente; sem chave, a rota responde 503.
- **Demonstração** (`apps/web/src/demo`): dados de exemplo na memória da aba, sem chamar a API. Os cálculos da Visão Geral são os mesmos arquivos da API.
- **Senha:** 8 a 128 caracteres, com maiúscula, minúscula, número e símbolo, sem o próprio nome ou e-mail e fora da lista de senhas comuns. Quem decide é a API; o medidor do cadastro só orienta.
- **Usuário de teste protegido:** `AUTH_MODE=dev` é recusado em produção e a API não sobe se o usuário não existir no banco.
- **Erros num formato só**, sem detalhes internos; Helmet, CORS só para as origens configuradas e limite de pedidos por minuto.
- **Importação de extrato (OFX):** o arquivo é lido no servidor, nada é gravado antes da prévia e da confirmação, e a gravação só acrescenta (nunca apaga nem altera o que já existe). Se o arquivo for de outra conta bancária que a escolhida, a tela avisa. O identificador de cada movimento é único por usuário e conta, garantido pelo banco.
- **Perfil do negócio (opcional):** ramo, cidade, porte e público, só com o que a pessoa digita, sem localização do navegador. Vai para a IA apenas o que foi preenchido, como dado e não como ordem, e sai junto ao excluir a conta.
- **Sem CPF e sem celular** por enquanto (minimização de dados, LGPD). Clientes e fornecedores guardam só o nome; a cobrança abre o WhatsApp para a pessoa escolher o contato.
- **Scripts de instalação de dependências desligados** (`allowScripts` no `package.json`): o esbuild e o Prisma funcionam sem eles.

### Limites conhecidos (escolhas conscientes)

- **O banco atualiza até 1 vez por dia.** A leitura gratuita (Meu Pluggy) renova as contas a cada 24 h; por isso o Pix recebido pode demorar a aparecer. Tempo real exigiria um plano pago do Pluggy ou ler a notificação do banco num app Android nativo.
- **Bloqueio por senha errada:** 3 erros travam o login daquele e-mail por 15 min. Protege contra chute de senha, mas permite que alguém trave a conta de outra pessoa que saiba o e-mail. Um desafio (CAPTCHA) resolveria, ao custo de mais um serviço.
- **Limite de pedidos por IP:** atrás de Vercel e Render ele usa o IP de quem acessa, mas quem chama a Render direto pode forjar o cabeçalho. A Render grátis não deixa fechar o acesso direto.
- **Servidor grátis:** a primeira chamada depois de um tempo parado pode levar cerca de um minuto, mesmo com o monitor.

### Vulnerabilidades conhecidas

O `npm audit` aponta 3 alertas altos numa só origem: a biblioteca `effect` usada pela ferramenta de linha de comando do Prisma (`prisma` → `@prisma/config`), que só roda ao gerar o cliente e aplicar migrações. Nenhum dado de usuário passa por ali. O alerta fica registrado até o Prisma publicar a correção; o CI falha apenas com vulnerabilidade crítica.

## Publicação

| Parte | Onde | Observação |
|---|---|---|
| Site e painel | Vercel (`apps/web`, `vercel.json`) | Repassa `/api` para a API: para o navegador é o mesmo site, e o cookie de login continua `SameSite=Strict` |
| API | Render (`render.yaml`) | Aplica as migrações ao subir. O serviço se chama `mintyo`, mas o endereço continua `treeyo-api.onrender.com` (a Render não muda o endereço ao renomear), e é esse que o `vercel.json` usa |
| Banco | Neon, PostgreSQL 18 | `DATABASE_URL` com pooling para a API, `DIRECT_URL` sem pooling para as migrações |
| E-mail | Gmail por um Google Apps Script (`MAIL_PROVIDER=google-script`) | Por HTTPS (a Render grátis bloqueia SMTP). Com domínio próprio, trocar para `MAIL_PROVIDER=resend` |

Passo a passo:

1. **Neon:** criar o projeto e copiar as duas URLs de conexão (com e sem pooling).
2. **E-mail:** na conta Gmail do projeto (verificação em duas etapas ligada), criar um projeto em script.google.com com o código de `apps/api/google-script/enviar-email.gs`, guardar um segredo longo em *Propriedades do script* (`SEGREDO`) e publicar como *App da Web*.
3. **Render:** *New → Blueprint* apontando para este repositório. Preencher no painel: `DATABASE_URL`, `DIRECT_URL`, `CORS_ORIGINS`, `MAIL_SCRIPT_URL` e `MAIL_SCRIPT_SECRET`. O `JWT_SECRET` é gerado pela própria Render.
4. **Vercel:** *Root Directory* = `apps/web`. Se a API tiver outro endereço, ajustar o `apps/web/vercel.json`.
5. Conferir `https://<site>/api/v1/health`, criar uma conta e receber o código.
6. A API grátis da Render dorme depois de 15 min parada. Um monitor externo (UptimeRobot, plano gratuito) chama `/api/v1/health` a cada 5 min. O agendamento do GitHub Actions em `.github/workflows/manter-api-acordada.yml` atrasa horas e não basta sozinho.
7. Notificações: gerar as chaves com `node apps/api/scripts/gerar-chaves-push.mjs` (grava `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` no `.env`) e copiar as duas para a Render.
8. `DIRECT_URL` precisa ser a conexão **sem** pooling do Neon: com o endereço `-pooler`, as migrações travam (`P1002`).

`TRUST_PROXY=2` (Vercel e Render na frente da API) faz o limite de tentativas usar o IP de quem acessa. Segredos nunca vão para o Git nem para o front: ficam só no painel da Render.
