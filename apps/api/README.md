<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. To connect it, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It writes the app key and secret into `.env` and makes every `nest start` script (`start`, `start:dev`, `start:debug`) load it. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand: create an application and an API key at [observe.nestjs.com](https://observe.nestjs.com), and set the pair as `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment the app runs in.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Fluxo de pedidos local

A partir da raiz do monorepo, copie `.env.example` para `.env` se ainda não tiver um arquivo de configuração. A URL padrão usa o PostgreSQL do Docker Compose.

```sh
docker compose up -d --wait postgres
pnpm install
pnpm --filter api db:generate
pnpm --filter api db:migrate
pnpm --filter api db:seed
pnpm dev
```

A API expõe `GET /catalog`, `GET /tables` e `POST /service-sessions`.
O seed carrega os produtos e mesas de demonstração. Uma mesa com atendimento
aberto aparece como ocupada. O encerramento de atendimentos ainda não faz parte
do fluxo.

Para rodar os testes de persistência, aplique a migration e o seed em um banco
de teste e forneça a URL em `TEST_DATABASE_URL` ao rodar
`pnpm --filter api test:e2e`.

O fluxo do garçom consulta `GET /open-tabs/:number` antes de selecionar
uma comanda. O seed disponibiliza as comandas abertas 101, 102 e 103
para demonstração. A operação de abertura pela portaria será implementada
com o fluxo próprio da portaria.

## Funcionários e acesso

Aplique as migrations e gere o cliente Prisma. No ambiente local, cadastre
o primeiro gerente pelo terminal. A senha fica oculta durante a digitação.

```bash
read -r -p 'Usuário do gerente: ' RMS_MANAGER_USERNAME
read -rs -p 'Senha do gerente: ' RMS_MANAGER_PASSWORD
RMS_MANAGER_USERNAME="$RMS_MANAGER_USERNAME" RMS_MANAGER_PASSWORD="$RMS_MANAGER_PASSWORD" pnpm --filter api identity:bootstrap
unset RMS_MANAGER_USERNAME RMS_MANAGER_PASSWORD
```

Para redefinir a senha, execute o mesmo comando com o usuário do gerente existente. A redefinição encerra as sessões desse gerente.

Acesse `/login` e use o painel `/operacao` para cadastrar funcionários
com uma ou mais funções.


### Turnos do caixa

`GET /cash-shifts/current` consulta o turno do operador e seus cinco últimos fechamentos. `POST /cash-shifts` abre um turno com `requestId`, `drawerId`, `openingInCents` e `confirmationInCents`. Os dois valores devem coincidir, inclusive zero. Somente um turno pode estar aberto por funcionário e por gaveta física. A gaveta deve estar ativa, livre e com saldo registrado igual ao contado na abertura. Logout não libera a gaveta; o fechamento libera e conserva o dinheiro contado como saldo para a próxima abertura.

`POST /cash-shifts/:id/movements` registra `SUPPLY` ou `WITHDRAWAL`, valor em centavos, motivo e `expectedCashInCents`. `POST /cash-shifts/:id/close` recebe contagem física, saldo esperado e justificativa quando houver diferença. Cada mutação exige UUID de idempotência. Somente o dono pode movimentar/fechar; valores digitais não compõem o dinheiro físico.

Recebimentos do caixa/gerente e de dívidas ficam vinculados ao turno; requisições novas são recusadas sem turno aberto. Reenvios de pagamentos já registrados continuam recuperáveis após o fechamento. Pagamentos históricos e recebimentos de garçom sem função de caixa não recebem atribuição retroativa.

Integração local com fixtures revertidos: `RMS_CASH_SHIFT_DB_TEST=1 pnpm --filter api exec vitest run --config vitest.config.e2e.ts test/cash-shifts.e2e-spec.ts` (executar na raiz do monorepo).

### Gavetas físicas — gerente

Em `/operacao/gerente`, use “Gavetas de caixa” para cadastrar as gavetas reais e o dinheiro conferido. Não são cadastradas gavetas automaticamente.

- GET `/cash-drawers`: ocupação, saldo calculado do turno e vinte ajustes recentes por gaveta.
- POST `/cash-drawers`: `requestId`, `name`, `balanceInCents`.
- POST `/cash-drawers/:id/balance`: `requestId`, `expectedBalanceInCents`, `balanceInCents`, `reason`; informe também `expectedShiftId` quando ocupada.
- POST `/cash-drawers/:id/withdrawals/:movementId/correct`: `requestId`, `expectedAmountInCents`, `amountInCents`, `expectedBalanceInCents`, `reason`.

Esses endpoints exigem MANAGER e não exigem turno próprio. Ajustes são compensatórios e auditáveis; sangrias originais e fechamentos passados permanecem preservados. Valores desatualizados são recusados. O gerente pode corrigir sangrias de turnos ainda abertos de outros operadores.

Turnos legados sem gaveta exigem vínculo explícito pelo proprietário via POST `/cash-shifts/:id/drawer`, com `requestId`, `drawerId`, `openingInCents` e `confirmationInCents`. A conferência usa somente o saldo registrado da gaveta; o turno legado é conciliado por ajuste auditável, sem reescrever lançamentos. A consulta de abertura não retorna saldos das gavetas nem saldo esperado legado. A gaveta deve estar livre; não é permitido mudar a gaveta de um turno já vinculado.

Sangria gerencial direta: POST `/cash-drawers/:id/withdrawals` recebe `requestId`, `amountInCents`, `reason`, `expectedBalanceInCents` e `expectedShiftId` quando ocupada. Exclusivo MANAGER, sem turno próprio ou conferência física. Os valores anteriores são controle de concorrência preenchido pela aplicação. Retirada não pode exceder o saldo. Registro WITHDRAWAL imutável, vinculado ao turno ocupante quando existir; em gaveta livre reduz o saldo da próxima abertura.

### Cadastro de cardápio

Ferramenta Cardápio no painel do gerente. GET `/menu` lista produtos (inclusive inativos) e cadastros de apoio. PUT `/menu/products/:id` cria/edita produto completo; PUT `/menu/categories/:id`, `/menu/ingredients/:id` e `/menu/containers/:id` recebem nome. PUT `/menu/modifier-groups/:id` recebe nome, mínimo/máximo e opções com ID, nome e acréscimo em centavos. Somente MANAGER. IDs novos são UUIDs gerados pela interface, reutilizados no reenvio; IDs existentes do seed são preservados.

Produto recebe nome, descrição, imagem (URL HTTP/HTTPS ou caminho local), preço base em centavos, categoria, destino BAR/KITCHEN, ativo, variantes, IDs de recipientes/grupos e composição (ingrediente, padrão, removível, preço opcional por porção adicional). Nenhum upload nesta etapa. Variações/opções com pedidos não podem ser excluídas; snapshots financeiros anteriores são preservados. Grupos são compartilhados. O cadastro de estoque permanece independente.

Integração com rollback: `RMS_MENU_DB_TEST=1 pnpm --filter api exec vitest run --config vitest.config.e2e.ts test/menu.e2e-spec.ts`.

### Demonstração pública com SQLite

Modo explícito para portfólio, sem PostgreSQL e sem senha. Ative **no backend**:

```env
RMS_DEMO_MODE=true
RMS_WEB_ORIGINS=https://seu-frontend.vercel.app
# Opcional; na Vercel somente /tmp é gravável:
RMS_DEMO_DB_PATH=/tmp/rms-portfolio-demo.db
# Opcional, exclusivamente para sessões públicas de demonstração:
RMS_DEMO_SESSION_SECRET=chave-exclusiva-deste-ambiente-demo
```

`NODE_ENV=production` sozinho **não** ativa a demonstração. `DATABASE_URL` é ignorada pelo backend em modo demo; PostgreSQL continua sendo o modo normal. Não existe fallback automático em caso de falha do banco. Seeds PostgreSQL e bootstrap do gerente são bloqueados em demonstração. Não execute migrations PostgreSQL para preparar SQLite.

No projeto do **frontend**, configure:

```env
NEXT_PUBLIC_API_URL=/api
RMS_API_PROXY_URL=https://endereco-publico-do-backend
```

O rewrite `/api/*` mantém os cookies HttpOnly/Secure/SameSite=Strict no domínio do frontend. Isso evita depender de cookies entre sites diferentes; não é necessário enfraquecer SameSite para usar a demo. `RMS_API_PROXY_URL` aponta para a raiz da API NestJS, sem `/api` ao final. O modo atual de publicação usa um projeto Vercel Services na raiz do monorepo; veja a configuração abaixo. Publicar apenas o Next isoladamente não publica o Nest automaticamente. Configure as variáveis em cada ambiente Production/Preview que vai demonstrar. Use Node 24 ou superior no backend.

Preparação após instalar dependências:

```bash
pnpm --filter api db:generate
```

O build da API já gera os dois clientes Prisma. Para desenvolvimento, prepare antes de `pnpm dev`; não precisa executar migration/seed SQLite manualmente. A primeira inicialização do backend cria o arquivo vazio, o schema e os fixtures na mesma transação. O arquivo é identificado por metadados e não é re-semeado a cada login. Versões conhecidas com migração aditiva são atualizadas sem apagar dados; arquivos desconhecidos ou versões sem migração são recusados. Para reiniciar uma demo, aponte `RMS_DEMO_DB_PATH` para **outro arquivo novo**, nunca para banco operacional. Sem caminho informado, usa `/tmp/rms-demo-<hash-do-schema>.db`.

Dados iniciais: sete perfis fixos (gerente, caixa, portaria, garçom, bar, cozinha e estoque), cinco produtos com personalizações, mesas do salão/mezanino/deck, três clientes fictícios, comandas 101–103 abertas, uma mesa com pedidos nas filas de cozinha/bar, duas gavetas, turno fictício do caixa aberto, itens de estoque, fechamentos recentes 104–105 (um no fiado) e compromisso operacional na agenda. O valor e o turno da demo são fictícios, sem representar contagem real. O modo normal mantém as regras de abertura. Produtos usam as fotos remotas de exemplo do catálogo, portanto as fotos dependem de acesso à internet.

GET `/identity/demo` só divulga os sete perfis fictícios quando o banco conectado é SQLite demonstrativo; em modo normal retorna `{ "enabled": false }`. POST `/identity/demo-login` recebe `employeeId` desses perfis e emite cookie de oito horas. Apenas esses IDs são elegíveis à entrada por seleção; funcionários criados na demonstração não ganham automaticamente acesso sem senha. Tokens demonstrativos não são aceitos como sessões PostgreSQL. Na demo, a sessão é assinada e não depende do arquivo local de outra instância; logout remove o cookie do navegador, mas não revoga cópias do token público até expirar. O ambiente é público para exploração, nunca para dados reais.

**Limitação importante na Vercel:** arquivos em `/tmp` pertencem a uma única instância, podem desaparecer e não são compartilhados. Uma sessão pode continuar reconhecida em outra instância, mas pedidos, pagamentos e alterações dessa instância podem divergir ou reiniciar. A interface avisa isso. SQLite local em Vercel Functions **não oferece uma demo com estado global persistente**. Para demonstração consistente entre vários dispositivos, hospede a API com disco persistente ou defina posteriormente um banco compartilhado; o frontend pode continuar na Vercel.

O schema SQLite é gerado do schema principal por `prisma/demo/prepare.ts`; UUIDs/datas nativos são adaptados e os arrays `Employee.roles`/`ScheduleEntry.sectors` são armazenados como JSON. O adaptador traduz os filtros `mode: insensitive` do PostgreSQL para LIKE do SQLite (case folding básico, sem equivalência Unicode completa). Índices parciais de atendimento/gavetas/operador preservam as exclusividades principais. As regras de domínio e DTOs permanecem os mesmos. Ao mudar o schema principal, execute novamente `db:generate`.

Teste sem Docker/PostgreSQL, com SQLite temporário descartado ao final:

```bash
pnpm --filter api exec vitest run --config vitest.config.e2e.ts test/demo-sqlite.e2e-spec.ts
```

### Ocupação e limpeza das mesas

`GET /tables` retorna `status` efetivo FREE, OCCUPIED ou CLEANING e `availableAt` quando há prazo. O estado considera atendimento ativo antes de qualquer expiração. Depois do último encerramento da mesa, aguarda limpeza por cinco minutos; após transferência do atendimento, a origem aguarda dois minutos. O backend considera a mesa disponível ao atingir o prazo, mesmo sem cron/job ou nova gravação; consultas periódicas das interfaces refletem a mudança. Limpeza bloqueia novo pedido e recebimento de transferência até liberação manual ou prazo.

`PATCH /tables/:id/status` recebe `{ "status": "FREE" }` ou `{ "status": "OCCUPIED" }`, exclusivo garçom/gerente. FREE limpa o prazo, mas é recusado com comandas ativas; OCCUPIED registra ocupação manual sem prazo. A transferência em `PATCH /tables/:id/attendance` preserva os vínculos de comandas/itens e muda a referência da mesa do lote no KDS. Não confundir esses estados com reservas de agenda, cuja integração operacional completa segue pendente.

A atualização SQLite para os campos de limpeza reconhece a versão imediatamente anterior e adiciona as colunas sem resetar fixtures ou dados; o arquivo padrão anterior pode ser reaproveitado em vez de criar um novo arquivo pelo hash.


## Vercel Services (configuração preparada, confirmação pendente)

Use a raiz do repositório como Root Directory do projeto Vercel. `vercel.json` define `web` (Next.js) e `api` (NestJS com `src/main.ts`), cada um com seu build `pnpm build`. O build da API gera ambos os clientes Prisma e o schema demo antes de compilar. Não execute migrations de produção durante builds de previews.

Roteamento proposto: `/(.*)` → `web`. `/api/*` é uma Route Handler Node do Next que remove `/api` e encaminha para a API interna usando o binding `RMS_API_INTERNAL_URL` em runtime. O browser usa `/api` por padrão; cookies, método, query, corpo e status são preservados. A API não tem rewrite público direto. Apenas `web` chama `api`; o binding não dispensa as permissões/login existentes.

Não cadastre `RMS_API_INTERNAL_URL`: a Vercel injeta essa variável. Remova configurações antigas de `NEXT_PUBLIC_API_URL` que apontem para localhost/outro deployment; deixe ausente ou `/api`. Remova `RMS_API_PROXY_URL` na Vercel Services: permanece apenas como alternativa para hospedagem independente. Fora da Vercel, o proxy local usa `http://localhost:3001`, sem mudar o `pnpm dev` existente.

Para a demo: `RMS_DEMO_MODE=true`, `RMS_DEMO_DB_PATH=/tmp/rms-portfolio-demo.db` (opcional) e uma `RMS_DEMO_SESSION_SECRET` exclusiva. Para dados reais: `RMS_DEMO_MODE=false` e `DATABASE_URL` PostgreSQL de produção. SQLite em `/tmp` continua temporário e separado por instância. Use Node 24 ou superior compatível com a plataforma.

Teste Services pela raiz com `vercel dev` (ou `vercel dev -L` para modo local). Esse comando inicializa os dois serviços e injeta o binding. A configuração foi preparada sem publicação e sem substituir os servidores locais já abertos. A CLI Vercel não estava disponível neste ambiente para executar essa validação; testes do proxy usam transporte simulado.

Instalação em Services: ambos os serviços fixam `npx --yes pnpm@12.18.0 install --frozen-lockfile`, alinhado ao `packageManager` da raiz e do web. O lockfile contém os metadados desse gerenciador; atualize-os com a mesma versão de pnpm se alterar o packageManager. Não use um override genérico `pnpm install` para forçar uma versão diferente na plataforma.
