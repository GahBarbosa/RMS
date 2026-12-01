# RMS Web

Frontend Next.js/React do RMS. O escopo e o histórico de decisões ficam em [ESCOPO.md](../../ESCOPO.md).

## Ambiente local

Na raiz do monorepo, com Node 24+ e pnpm 12.18.0:

```bash
pnpm install --frozen-lockfile
cp .env.example .env
pnpm --dir apps/api db:generate
pnpm dev
```

O exemplo usa `RMS_DEMO_MODE=true`: a API prepara SQLite com dados fictícios e o login permite selecionar um perfil. Para PostgreSQL, configure `RMS_DEMO_MODE=false`, `DATABASE_URL` e o banco Docker; siga as migrations/seed descritas no [README da API](../api/README.md).

O frontend abre em http://localhost:3000. As chamadas usam `/api` e são encaminhadas à API local na porta 3001. Não é necessário criar outro workspace ou lockfile dentro de apps/web. Não sobrescreva arquivos .env existentes.

## Atendimento

O garçom e o gerente usam o mesmo StartAttendanceButton: cria/salva o draft e abre `/operacao/garcom/atendimento?draftId=...`. O fluxo usa sessionStorage e mantém o rascunho quando a confirmação da API falha. A antiga árvore `/pedidos` foi removida, sem redirecionamentos.

## Verificações

```bash
pnpm --dir apps/web test
pnpm --dir apps/web lint
pnpm check:vercel
```

`check:vercel` executa instalação e build de ambos os serviços em uma cópia temporária, preservando o servidor dev e mostrando os erros completos. Não emula os bindings da plataforma. Para build somente do frontend no checkout atual: `pnpm build:web` (evite junto do dev na mesma pasta).

## Vercel

Use o projeto Services na raiz do repositório, definido em `vercel.json`. O serviço web recebe tráfego público e usa o binding RMS_API_INTERNAL_URL para encaminhar `/api/*` ao NestJS. A variável do binding é injetada em runtime, não deve ser cadastrada manualmente. A configuração e limitações do SQLite em Functions estão no [README da API](../api/README.md).
