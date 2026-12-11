# Life OS 2027 — Proposta Técnica (v0.1)

**Data:** 11/12/2026 · **Status:** implementada (v1, 11/12/2026) — ver `docs/DECISOES.md` para as premissas adotadas · **Base:** `LIFE_OS_2027.md`

Este documento responde à Parte 19 da especificação. A implementação seguiu esta proposta; desvios e premissas estão em `docs/DECISOES.md`.

---

## 1. Entendimento do produto

O Life OS é um sistema pessoal de um único usuário que precisa resolver um problema de **consistência**, não de planejamento. O planejamento do início do ano costuma morrer no Trello porque registrar dá trabalho e o sistema não mostra o que importa agora.

Por isso, três coisas definem o sucesso do produto, mais do que a quantidade de módulos:

1. **Registrar em segundos.** Água, hábito, gasto e série de treino precisam levar de 1 a 3 toques.
2. **A tela "Hoje" responde o que fazer agora**, em vez de exibir todos os dados.
3. **Voltar depois de dias parado não pune.** Pendências podem ser reagendadas em lote e dias sem registro não contam como falha.

Há também dois domínios em que errar é inaceitável: **finanças** (sem despesa duplicada) e **nutrição** (sem número inventado). Os dois serão tratados como lógica pura, isolada e coberta por testes.

## 2. Riscos e pontos ambíguos

| # | Ponto | Por que importa | Proposta |
|---|-------|-----------------|----------|
| R1 | **Competência de compra parcelada.** Uma compra de R$ 1.200 em 12x conta como R$ 1.200 no mês da compra ou como R$ 100 por mês? | Muda todos os relatórios de "quanto gastei no mês". | Duas visões explícitas: **Gastos** (competência, valor cheio na data da compra) e **Fluxo de caixa/Compromissos** (parcela por fatura). **Preciso da sua confirmação.** |
| R2 | **TBCA não tem API pública** e os termos de uso para importação em massa não são claros. | A fonte primária de nutrição pode não ser importável. | Começar com a **TACO 4ª ed. (Unicamp, download público)** e com o **USDA FoodData Central** (domínio público, API gratuita). Verificar a licença da TBCA antes de importar qualquer dado dela. Alimentos de marca entram pelo rótulo, digitados pelo usuário e marcados como tal. |
| R3 | **Timer de descanso com a tela bloqueada.** Um PWA não roda código em segundo plano de forma confiável, especialmente no iOS. A vibração não existe no Safari do iOS. | O fluxo de treino é crítico. | O timer será baseado em horário de término (`ends_at`), não em contagem, e sobrevive a fechar o app ou bloquear a tela. Notificação local onde o sistema permitir. O alerta sonoro só é garantido com o app aberto. Se isso não bastar, o caminho é o Capacitor (Fase 8). |
| R4 | **Supabase gratuito pausa o projeto depois de 7 dias sem atividade** e não oferece backup gerenciado. | É o mesmo cenário de "perdemos o banco" do EVORA antigo. | Um GitHub Action semanal faz `pg_dump` como backup e ao mesmo tempo mantém o projeto ativo. Exportação JSON/CSV no app na Fase 8. |
| R5 | **Offline completo é caro.** | Pode atrasar o MVP inteiro. | Offline só em três fluxos: água, check de hábito e sessão de treino. O resto exige conexão e mostra isso com clareza. |
| R6 | **Contas e infraestrutura.** O documento pede contas pessoais, separadas da Agência GET, mas o repositório indicado é `agenciaget/27`. | Mistura de propriedade e cobrança no futuro. | Você decide. Funciona dos dois jeitos. Só aviso porque contradiz a Parte 3.2. |
| R7 | **Escopo enorme** (11 módulos). | Risco de repetir o EVORA: muita coisa começada e nada usável. | Um MVP utilizável no dia a dia primeiro (seção 10). |

## 3. Stack recomendada

Mantenho a stack sugerida, com estes detalhes:

| Camada | Escolha | Justificativa |
|--------|---------|---------------|
| Framework | **Next.js 16** (App Router) + React 19 + TypeScript strict | Já conhecido. Server Actions reduzem o código de API. Atenção: no Next 16, o `middleware` passou a se chamar `proxy`. |
| Estilo | **Tailwind CSS v4** | Configuração direto no CSS e design tokens em variáveis. |
| Componentes | **shadcn/ui** (Radix por baixo) | O código fica no repositório e não vira dependência visual pesada. Já é acessível. |
| Validação | **Zod** | Um schema só valida no cliente e no servidor. |
| Banco/Auth | **Supabase** (Postgres + Auth + RLS) via `@supabase/ssr` | Gratuito, relacional, com RLS nativo. |
| Datas | **date-fns** + **date-fns-tz** | Leve e tipado. |
| Recorrência | **rrule** (padrão RFC 5545) | Um formato só para tarefas, hábitos e despesas recorrentes. |
| Offline | **IndexedDB via Dexie** + fila de sincronização própria | Apenas nos três fluxos offline. |
| PWA | Manifest + service worker (Serwist ou escrito à mão) | Validar a compatibilidade com o Turbopack do Next 16 na Fase 1. |
| Gráficos | **Recharts**, só onde ajudar a decidir | Poucos gráficos, todos simples. |
| Testes | **Vitest** (domínio) + **Playwright** (fluxos críticos) | Os cálculos de finanças, nutrição e treino ficam em funções puras e testáveis. |
| Hospedagem | **Vercel Hobby** | Gratuita para uso pessoal e não comercial. |

**O que não vou usar:** Redux, ORM (Prisma/Drizzle), CSS-in-JS ou bibliotecas de animação pesadas. Os tipos do banco serão gerados com `supabase gen types`.

## 4. Arquitetura geral

```
Navegador / PWA
 ├─ Server Components (leitura)  ──►  Supabase (Postgres + RLS)
 ├─ Server Actions (escrita, Zod)  ──►  Supabase
 └─ Fluxos offline (Dexie) ──fila──► Server Actions ao reconectar
                 │
            src/domain/*  (funções puras: dinheiro, faturas, macros, treino)
```

- **Leituras** em Server Components com o cliente Supabase do usuário, ou seja, o RLS sempre se aplica.
- **Escritas** por Server Actions validadas com Zod. A chave `service_role` não é usada no app.
- **Regras críticas** ficam em `src/domain`, sem React e sem Supabase, e são 100% testáveis.
- **Agregações pesadas** (relatórios financeiros e médias) ficam em *views* ou funções SQL no banco.

## 5. Estrutura de diretórios

```
life-os/
├─ docs/
│  ├─ LIFE_OS_2027.md            # especificação
│  ├─ PROPOSTA_TECNICA.md        # este arquivo
│  └─ decisions/                 # ADRs curtos (001-dinheiro-em-centavos.md, ...)
├─ supabase/
│  ├─ migrations/                # versionadas, uma por mudança
│  ├─ seed/                      # TACO, USDA (dados reais com fonte)
│  └─ tests/                     # testes de RLS (pgTAP)
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login/
│  │  ├─ (app)/hoje/             # dashboard
│  │  ├─ (app)/planejar/         # objetivos, projetos, tarefas, calendário, inbox
│  │  ├─ (app)/habitos/
│  │  ├─ (app)/saude/            # corpo, alimentação, água
│  │  ├─ (app)/treinos/          # biblioteca, planos, sessão ativa, atividades
│  │  ├─ (app)/financas/
│  │  ├─ (app)/revisoes/
│  │  └─ (app)/ajustes/
│  ├─ features/<modulo>/         # components/, actions.ts, queries.ts, schemas.ts
│  ├─ domain/                    # money/, finance/, nutrition/, training/, habits/, dates/
│  ├─ components/ui/             # shadcn + design system
│  ├─ lib/supabase/              # client, server, proxy helpers
│  ├─ lib/offline/               # Dexie + fila de sync
│  └─ proxy.ts                   # sessão/auth (antigo middleware)
└─ tests/e2e/                    # Playwright
```

## 6. Modelo de dados

### 6.1 Convenções gerais

- Toda tabela pessoal tem `user_id uuid not null default auth.uid() references auth.users`.
- PK `id uuid default gen_random_uuid()`, mais `created_at` e `updated_at` (atualizado por trigger).
- **Arquivamento em vez de exclusão:** `archived_at timestamptz` em entidades importantes. As FKs financeiras usam `on delete restrict`, sem cascata acidental.
- **Dinheiro:** `bigint` em **centavos** (`amount_cents`), sempre positivo, com o sentido definido pelo tipo do lançamento. Sem ponto flutuante em nenhum lugar. Moeda `BRL` fixa por enquanto, com coluna `currency` reservada.
- **Nutrição:** `numeric(10,3)` para quantidades e nutrientes por 100 g.
- **Integridade entre usuários:** FKs compostas `(id, user_id)` nas relações críticas (por exemplo, um lançamento só pode apontar para uma conta do mesmo usuário), além do RLS.

### 6.2 Entidades por módulo (MVP marcado com ●)

**Núcleo**
- ● `profiles` (nome, `timezone` padrão `America/Sao_Paulo`, data de nascimento)
- ● `user_settings` (JSON tipado: refeições padrão, botões de água, preferências de RIR/RPE, dashboard)
- ● `life_areas` (carreira, finanças, saúde…, editáveis)
- `contexts` (trabalho, universidade, pessoal…)

**Planejamento**
- ● `goals` (área, motivo, início, prazo, métrica, `start_value`/`target_value`, status, prioridade)
- ● `goal_progress_logs` (histórico; alterar uma meta não apaga o histórico)
- ● `goal_milestones`
- ● `projects` (goal_id opcional, contexto)
- ● `tasks` (project_id/goal_id opcionais, `due_date date`, `due_at timestamptz` opcional, prioridade, status, `estimate_min`, `spent_min`, `rrule`, notas)
- ● `calendar_events` (`all_day`, `starts_at`/`ends_at` ou `date`, tipo: evento/viagem/feriado/festa/prova/prazo)
- ● `inbox_items` (texto livre, depois convertido em `converted_to_type`/`converted_to_id`)
- `planned_purchases` (valor estimado, status: ideia → planejado → economizando → realizado/cancelado, `financial_goal_id`)

**Hábitos**
- ● `habits` (tipo `build` | `reduce`, `measure`: boolean/quantidade/duração, meta, `rrule`, horário, ativo)
- ● `habit_logs` (`habit_id`, `log_date date`, status `done`/`partial`/`skipped`/`occurred`, valor, nota). Único por (habit_id, log_date). **A ausência de log não vira falha.**

**Saúde e alimentação**
- `body_metrics` (data, peso, opcionais)
- `nutrition_targets` (kcal, P/C/G, `source`: estimativa/profissional/manual, `valid_from`), com histórico e sem alteração automática
- `meal_types` (editáveis e ordenáveis)
- `food_sources` (TACO, USDA, rótulo, usuário, com versão e referência)
- `food_items` (nome, `state`: cru/cozido/preparado, nutrientes por 100 g, `source_id`, `source_ref`, `is_user_edited`)
- `food_portions` (conversões **específicas do alimento**, por exemplo "1 fatia = 25 g", com a fonte)
- `meal_entries` (data, meal_type, food_item, quantidade, unidade, `grams_resolved`, **snapshot dos nutrientes calculados**, para que corrigir um alimento depois não reescreva o passado sem aviso)
- ● `hydration_logs` (data/hora, ml)

**Treinos**
- `exercises` (grupo muscular, equipamento, instruções, padrões)
- `workout_plans` + `workout_plan_exercises` (ordem, séries, reps alvo, descanso, carga sugerida)
- `workout_sessions` (status `active`/`finished`/`abandoned`, `started_at`, `rest_ends_at`), **retomável**
- `workout_session_exercises` + `workout_sets` (reps, `load_kg numeric`, status planejada/concluída/pulada, RIR/RPE nulos permitidos)
- `sports_activities` (modalidade, início, duração, intensidade opcional, local)

**Finanças** (modelo "partidas simples com contas", detalhado em 7.3)
- `financial_accounts` (tipo: corrente, digital, dinheiro, reserva, **cartão de crédito**). O cartão é uma conta de passivo com `closing_day`, `due_day`, `limit_cents` e `payment_account_id`.
- `categories` (hierárquica: `parent_id`; tipo receita/despesa; `essential` opcional)
- `transactions` (`kind`: `expense` | `income` | `transfer` | `refund`; `account_id`; `to_account_id` em transferências; `occurred_on` (competência); `settled_on`; status; `refund_of_id`; `installment_plan_id`)
- `installment_plans` (compra parcelada: total, nº de parcelas, primeira fatura)
- `installments` (nº, valor, `invoice_id`). A soma das parcelas é igual ao total por construção (o centavo de diferença vai para a primeira parcela).
- `invoices` (cartão, competência `YYYY-MM`, fechamento, vencimento, status). Os totais são **calculados**, não armazenados.
- `recurring_rules` (modelo de lançamento + `rrule`). As ocorrências são geradas como lançamentos `previsto`.
- Fase 6: `assets`, `liabilities`, `net_worth_snapshots`, `financial_goals`, `budgets`.

**Produtividade e revisões**
- `focus_sessions`, `reviews` (`period`: semana/mês/ano, `period_start`, respostas em JSON tipado), `notes`.

### 6.3 Índices principais
`(user_id, due_date)` em tasks; `(user_id, log_date)` em habit_logs, meal_entries e hydration_logs; `(user_id, occurred_on)` e `(user_id, account_id, occurred_on)` em transactions; `(invoice_id)` em installments; busca de alimentos com `pg_trgm` + `unaccent` em `food_items.name`.

## 7. Segurança, datas, dinheiro, recorrência e sincronização

### 7.1 Autenticação e RLS
- Supabase Auth com **e-mail + senha** e, opcionalmente, magic link. Cadastro público **desativado** depois de criar a sua conta, porque o app é só seu.
- RLS ativado em **todas** as tabelas, com o padrão `using ((select auth.uid()) = user_id)` para select/update/delete e `with check` igual no insert/update.
- Tabelas de referência (TACO/USDA) ficam somente leitura para usuários autenticados.
- **Testes de RLS** em pgTAP: um usuário B não lê nem altera dados do usuário A.
- Segredos só em `.env.local` e nas variáveis da Vercel. `.env*` no `.gitignore`. A chave `service_role` só existe em scripts de seed locais.

### 7.2 Datas e fuso horário
- Instantes (`timestamptz`) em UTC. **Datas de calendário** (dia do hábito, da refeição, competência financeira) em `date`, calculadas no fuso do perfil.
- Isso evita o bug clássico de registrar às 23h e cair no dia seguinte.
- O fuso do perfil é a fonte de verdade, não o do navegador.

### 7.3 Dinheiro e regras de cartão
- Tudo em centavos inteiros. Formatação só na interface (`Intl.NumberFormat('pt-BR')`).
- **Compra no cartão** gera **um** `expense` na conta-cartão. Isso aumenta o saldo devedor do cartão.
- **Pagamento de fatura** gera um `transfer` da conta corrente para a conta-cartão. Não é despesa.
- **Transferência entre contas próprias** também é `transfer`, fora dos relatórios de receita e despesa.
- **Estorno** gera um `refund` ligado ao lançamento original e abate a categoria original.
- **Parcelamento**: 1 `expense` (valor cheio, competência = data da compra) + N `installments` que alimentam faturas e fluxo de caixa. *(Depende da resposta à pergunta R1.)*
- Relatório de despesas = `kind in (expense) - refund`. Transferências nunca entram. Isso fica garantido por testes.

### 7.4 Recorrências
- `rrule` em texto para tarefas, hábitos e despesas recorrentes.
- Hábitos e tarefas: ocorrências **calculadas** na leitura, sem gerar linhas antecipadas.
- Finanças: lançamentos `previsto` gerados numa janela de 3 meses, porque precisam aparecer no fluxo de caixa e poder ser confirmados ou editados um a um.

### 7.5 Sincronização
- **Online (padrão):** Server Action e revalidação. Sem estado global complexo.
- **Offline (3 fluxos):** a ação grava no IndexedDB com `client_id uuid` e entra numa fila. Ao reconectar, envia para o servidor, que faz *upsert* idempotente por `client_id`, então reenviar não duplica.
- **Conflitos:** a última escrita vence por registro, o que é suficiente para um usuário só. A sessão de treino é editada sempre no mesmo aparelho.
- Indicador discreto de status: "sincronizado", "3 pendentes" ou "offline".

## 8. PWA e uso mobile

- Manifest com ícones, `display: standalone`, cor de tema e atalhos (Registrar água, Iniciar treino).
- Service worker: cache do *shell* e dos assets estáticos para abrir rápido. Dados sempre do banco ou do IndexedDB.
- Sessão de treino: o estado fica espelhado no IndexedDB a cada série. Fechou o app? Ao reabrir, o banner "Continuar treino" aparece.
- Timer: `rest_ends_at` salvo. A tela calcula o restante a partir disso. Wake Lock API para manter a tela acesa durante o treino, se você quiser.
- Android nativo (Capacitor): só se o PWA mostrar limitações reais (timer, notificações).

## 9. Design system e navegação

**Direção:** neutra, editorial, com tipografia forte e cor só para significado.

- **Base:** escala de cinzas neutra (zinc), fundo claro com **modo escuro**, uma cor de destaque. Proponho reaproveitar o **verde** do EVORA, mais sóbrio.
- **Cores semânticas:** verde = concluído/dentro da meta, âmbar = atenção, vermelho = só erro ou estouro real.
- **Tipografia:** Geist Sans + Geist Mono (números tabulares para dinheiro e macros).
- **Superfícies:** listas e linhas divididas em vez de cards para tudo. Cards só para agrupar ações.
- **Espaçamento** em grade de 4 px. Alvos de toque ≥ 44 px.
- **Estados vazios** com uma frase e uma ação. Toast curto ao salvar.

**Navegação mobile (barra inferior):**
`Hoje · Planejar · [ + ] · Treino · Finanças`. O **+** central abre o *registro rápido* (despesa, receita, refeição, água, hábito, treino/atividade, tarefa, nota). Hábitos, Saúde, Revisões e Ajustes ficam em "Hoje" e num menu de perfil.

**Desktop:** barra lateral recolhível com os 11 itens e o atalho `N` para registro rápido.

**Tela "Hoje" (MVP):** saudação + data → banner de retomada (se ficou dias fora) → 3 prioridades → agenda/tarefas do dia → hábitos de hoje (check em 1 toque) → água (botões 200/300/500) → treino programado → (depois) macros e resumo financeiro.

## 10. MVP e fases

Ajustei a ordem do documento para ter algo **usável em poucas semanas** e deixar o risco maior (base nutricional) para depois de o app já estar em uso.

| Etapa | Conteúdo | Pronto quando |
|-------|----------|---------------|
| **0. Fundação** | Repositório, Next 16, Tailwind, shadcn, Supabase (novo projeto), Vercel, auth, RLS, CI (lint, typecheck, testes), backup semanal, ADRs | Login funciona em produção. Teste de RLS passa. |
| **1. Casca** | Layout responsivo, navegação, "Hoje" vazio, Ajustes, PWA instalável, registro rápido (estrutura) | Instalável no celular, sem erros em 360 px. |
| **2. Execução (MVP)** | Áreas, objetivos, projetos, tarefas, inbox, calendário, hábitos (construir/reduzir), **água**, retomada sem culpa, revisão semanal simples | **Você usa todos os dias.** |
| **3. Treinos** | Biblioteca, planos A/B/C, sessão ativa com timer, histórico por exercício, outras modalidades | Critérios 17.4 passam, inclusive fechar e reabrir no meio. |
| **4. Alimentação** | Perfil corporal, peso, metas, base TACO + USDA, diário, macros, médias | Critérios 17.3 passam e os cálculos conferem com a fonte. |
| **5. Finanças** | Contas, categorias, lançamentos, cartões, faturas, parcelas, recorrências, relatórios, fluxo de caixa, visão "renda comprometida" | Critérios 17.2 passam. Zero duplicidade. |
| 6. Patrimônio | Ativos, passivos, patrimônio líquido, metas financeiras, orçamento opcional | |
| 7. Produtividade e revisões | Foco, revisão mensal/anual, relatórios integrados | |
| 8. Refinamento | Mais offline, notificações, exportação, CSV/OFX, acessibilidade, Capacitor | |
| 9. IA opcional | Resumos, categorização, registro por linguagem natural, com consentimento e limite de custo | |

Cada etapa termina com o app funcionando em produção e com um resumo do que foi feito, de como testar e das limitações.

## 11. Serviços externos, limites e custos

| Serviço | Uso | Plano | Limites relevantes |
|---------|-----|-------|--------------------|
| GitHub | Código + Actions | Gratuito | Actions gratuito em repositório privado dentro da cota mensal, suficiente para CI + backup. |
| Supabase | Banco, Auth | Free | ~500 MB de banco e **pausa depois de 7 dias sem uso**. Sem backup gerenciado, por isso o backup via Action. |
| Vercel | Hospedagem | Hobby | Uso pessoal/não comercial. Limites de função muito acima do necessário. |
| USDA FoodData Central | Nutrição complementar | Gratuito | Chave de API gratuita (~1.000 req/h). Prefiro importar o dataset e não depender da API em tempo real. |
| TACO (Unicamp) | Nutrição BR | Gratuito | ~600 alimentos, download público. |
| TBCA (USP) | Nutrição BR | — | **Licença de importação a confirmar.** |
| Open Food Facts | Código de barras (futuro) | Gratuito (ODbL) | Qualidade variável. Exibir sempre a fonte. |
| Provedor de IA | Fase 9 | Pago por uso | Só com aprovação. Limite mensal configurável. |

**Custo previsto até a Fase 8: R$ 0.**

## 12. Plano de testes

**Unitários (Vitest, `src/domain`):**
- Dinheiro: soma, divisão de parcelas (R$ 100,00 em 3x = 33,34 + 33,33 + 33,33), formatação.
- Fatura: em que fatura cai uma compra (antes e depois do fechamento, virada de ano, dia 31 em fevereiro).
- Relatórios: compra no cartão + pagamento da fatura = **uma** despesa. Transferência = zero em receita e despesa. Estorno abate a categoria.
- Nutrição: conversão de porção → gramas → macros. Arredondamento. Recusa de cálculo sem conversão confiável.
- Treino: transições de estado da sessão. Timer por `ends_at` (inclusive "app fechado por 5 min").
- Hábitos: consistência por período sem penalizar dias sem registro. Ocorrências de `rrule`.
- Datas: registro às 23h30 no fuso de São Paulo cai no dia certo.

**Banco (pgTAP):** RLS isola usuários em todas as tabelas. Constraints de valor positivo e de FK do mesmo usuário.

**E2E (Playwright, viewport mobile):** os roteiros das seções 17.2 a 17.5 do documento, automatizados conforme cada módulo for entregue.

**CI:** lint + typecheck + Vitest a cada push. pgTAP + E2E antes de cada etapa ser dada como pronta.

## 13. Complexidade qualitativa

| Módulo | Complexidade | Principal risco |
|--------|--------------|-----------------|
| Planejamento/hábitos | Média | Recorrência e retomada |
| Treinos | Média-alta | Timer em segundo plano no PWA |
| Alimentação | Alta | **Qualidade e licença dos dados**, não o código |
| Finanças | Alta | Regras contábeis e faturas |
| Patrimônio/relatórios | Média | — |
| Offline | Alta se ampliado | Por isso fica restrito a 3 fluxos |
