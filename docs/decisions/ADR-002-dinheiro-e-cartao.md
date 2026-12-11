# ADR-002 — Dinheiro em centavos e cartão como conta de passivo

**Status:** aceito · 11/12/2026

## Decisão
- Valores em `bigint` de centavos. Não há ponto flutuante em dinheiro.
- O cartão de crédito é uma conta (`kind = credit_card`). A compra gera **uma** transação de despesa e N linhas em `installments` com o mês da fatura. O pagamento de fatura é uma `transfer` para o cartão, com `invoice_month`.
- A regra de fatura fica em `src/domain/finance.ts`, que é puro e testado.

## Consequências
Os relatórios por competência nunca contam o pagamento da fatura como gasto. Mudar o dia de fechamento recalcula as parcelas das compras do cartão.
