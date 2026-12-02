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

Configure DATABASE_URL e suba o PostgreSQL do Docker; siga as migrations/seed descritas no [README da API](../api/README.md). A API local não tem modo SQLite. A demonstração na Vercel funciona diretamente no navegador com dados fictícios persistidos em localStorage, sem acessar o backend. Para testar essa demo localmente, abra /login?demo=1 em uma aba separada; feche a aba para voltar à API normal.

O frontend abre em http://localhost:3000. As chamadas usam `/api` e são encaminhadas à API local na porta 3001. Não é necessário criar outro workspace ou lockfile dentro de apps/web. Não sobrescreva arquivos .env existentes.

## Atendimento

O garçom e o gerente usam o mesmo StartAttendanceButton: cria/salva o draft e abre `/operacao/garcom/atendimento?draftId=...`. O fluxo usa sessionStorage e mantém o rascunho quando a confirmação da API falha. A antiga árvore `/pedidos` foi removida, sem redirecionamentos.

## Verificações

```bash
pnpm --dir apps/web test
pnpm --dir apps/web lint
pnpm check:vercel
```

`check:vercel` executa instalação e build do frontend em uma cópia temporária, preservando o servidor dev e mostrando os erros completos. Não emula os bindings da plataforma. Para build somente do frontend no checkout atual: `pnpm build:web` (evite junto do dev na mesma pasta).

## Vercel

Use o projeto Services na raiz do repositório, definido em `vercel.json`. Somente o serviço web é publicado. O modo demonstração é selecionado nos hosts *.vercel.app e não depende de variável de ambiente. Dados ficam neste navegador, compartilhados entre abas da mesma origem; perfis ficam em sessionStorage por aba. Não há segurança/autenticação real na demo, nem compartilhamento entre dispositivos. Nunca informe dados reais. Use Restaurar demonstração para reiniciar os fixtures; limpar dados do navegador também os apaga. NestJS/PostgreSQL permanecem para operação local, com login por senha.
