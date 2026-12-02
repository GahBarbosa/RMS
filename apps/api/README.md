# RMS API

Backend NestJS do RMS. Persistência PostgreSQL para operação local. A demonstração pública roda no navegador com localStorage e não chama esta API. O escopo central fica em [ESCOPO.md](../../ESCOPO.md).

## Ambiente local

Use Node 24+ e pnpm 12.18.0 na raiz do monorepo. Copie `.env.example` para `.env` somente se o arquivo ainda não existir. A API usa DATABASE_URL para conectar ao PostgreSQL do Docker. Nenhuma variável de modo demonstração é necessária.

```sh
pnpm install --frozen-lockfile
pnpm --filter api db:generate
pnpm dev
```

Com uma DATABASE_URL válida, prepare o PostgreSQL local:

```sh
docker compose up -d --wait postgres
pnpm --filter api db:migrate
pnpm --filter api db:seed
```

O seed PostgreSQL deve ser usado apenas no banco local de desenvolvimento. Para integrações, use um banco de teste com TEST_DATABASE_URL e as flags específicas descritas nas seções abaixo.

GET `/` identifica o serviço como `{ "name": "RMS", "service": "api" }`, sem verificar saúde do banco. A API expõe catálogo, mesas e confirmação transacional em POST `/service-sessions`. A portaria abre comandas; o garçom consulta GET `/open-tabs/:number` antes de lançar pedidos. Fechamento, pagamentos, transferência e limpeza das mesas já fazem parte do fluxo atual.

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

Acesse `/login` e use Cadastro de equipe no painel `/operacao/gerente` para cadastrar funcionários com uma ou mais funções.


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

## Disponibilidade das mesas

GET `/tables` inclui mesas vazias e seu estado disponível, ocupado ou aguardando limpeza. O garçom pode liberar uma mesa sem comandas abertas ou marcar ocupação manual. O último fechamento inicia limpeza de cinco minutos; transferência inicia dois minutos na origem. A liberação automática é calculada nas consultas após o prazo, sem tarefa de sincronização cloud. Uma mesa com comanda aberta não pode ser liberada; a transferência atualiza o atendimento usado pelos pedidos do bar/cozinha.

## Demonstração pública no navegador

A demonstração em hosts *.vercel.app usa exclusivamente localStorage para dados e sessionStorage para o perfil da aba. Não usa cookies da API nem exige banco ou variáveis RMS_DEMO_*. O SQLite e os endpoints demo da API foram removidos.

No desenvolvimento local, o frontend usa esta API com PostgreSQL e login por senha. Para explorar a demonstração localmente de forma explícita, abra /login?demo=1; a escolha dura apenas naquela aba. Feche a aba para voltar ao uso normal da API. O aviso da demo permite restaurar os dados fictícios sem afetar PostgreSQL ou preferências visuais.

## Vercel

O vercel.json na raiz publica somente o frontend. O serviço api e o binding entre serviços foram retirados da demonstração; NestJS/PostgreSQL permanecem disponíveis para desenvolvimento local. O frontend mantém o proxy /api para uso local ou para hospedagem própria da API, com RMS_API_PROXY_URL opcional. Não há fallback para localStorage quando uma API real falha: a escolha de transporte é explícita pelo host da demonstração ou preview local.

## Verificação isolada

Execute pnpm check:vercel na raiz para instalar e compilar o frontend em uma cópia temporária sem .env/node_modules do checkout. Não publica nem testa o PostgreSQL. Para a API, use pnpm build:api, os testes unitários e as integrações PostgreSQL com TEST_DATABASE_URL/flags específicas. A API gera apenas o cliente Prisma PostgreSQL.
