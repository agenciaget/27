# Life OS

Sistema pessoal para organizar o dia a dia: planejamento (tarefas, objetivos, projetos, calendário, inbox), hábitos, saúde (água, peso, alimentação com base TACO), treinos (sessão com cronômetro de descanso), finanças (contas, cartões com faturas e parcelas, orçamento, recorrências, relatórios, patrimônio e metas), foco e revisões.

Especificação completa: [`docs/LIFE_OS_2027.md`](docs/LIFE_OS_2027.md) · Proposta técnica: [`docs/PROPOSTA_TECNICA.md`](docs/PROPOSTA_TECNICA.md) · Premissas adotadas: [`docs/DECISOES.md`](docs/DECISOES.md)

## Stack

- **Next.js 16** (App Router, Server Actions, `proxy.ts`) + **React 19** + **TypeScript**
- **Tailwind CSS v4** (tema claro/escuro)
- **Supabase** (Postgres + Auth + Row Level Security em todas as tabelas)
- **PWA** instalável, com fila offline (Dexie) para água, hábitos e séries de treino
- **Vitest** + **PGlite** (Postgres em memória para testar schema e RLS)

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha com os dados do seu projeto Supabase
npm run dev                  # http://localhost:3000
```

O banco precisa estar criado antes: siga [`docs/SETUP.md`](docs/SETUP.md).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sem emitir arquivos |
| `npm test` | testes de domínio + testes de banco/RLS (PGlite) |
| `npm run db:bundle` | gera `supabase/bundle.sql` (todas as migrações em um arquivo) |

## Estrutura

```
src/
  app/(app)/         telas autenticadas (hoje, planejar, habitos, saude, treinos, financas, foco, revisoes, ajustes)
  app/login, auth/   autenticação
  app/api/export     exportação JSON dos dados do usuário
  components/        UI (primitivas, diálogo, gráficos SVG) e shell (navegação, + rápido)
  domain/            regras puras e testadas (dinheiro, datas, finanças, nutrição, treino, hábitos, recorrência)
  features/          server actions e formulários por módulo
  lib/               Supabase, sessão, helpers de actions, fila offline
supabase/migrations/ schema + RLS, seed TACO (597 alimentos), funções de busca
tests/db/            testes de schema e isolamento entre usuários
scripts/             extração da TACO e bundle de migrações
```

## Princípios que o código protege

- Dinheiro sempre em **centavos inteiros**; datas como `YYYY-MM-DD` no fuso do usuário.
- **Compra no cartão é despesa uma única vez** (na data da compra); pagamento de fatura é transferência.
- **Nenhum valor nutricional inventado**: campos ausentes na TACO ficam vazios e o total avisa quando está incompleto.
- Dias sem registro **não contam como falha** em hábitos.
- Nada é apagado por padrão: itens são **arquivados**.
