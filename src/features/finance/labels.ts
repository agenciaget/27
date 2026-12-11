import type { AccountKind } from "@/lib/types";

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  checking: "Conta corrente",
  digital: "Conta digital",
  cash: "Dinheiro",
  savings: "Poupança / reserva",
  investment: "Investimento",
  credit_card: "Cartão de crédito",
  other: "Outra",
};

export const TX_STATUS_LABEL = { planned: "Previsto", pending: "Pendente", settled: "Pago", canceled: "Cancelado" } as const;
export const TX_KIND_LABEL = { expense: "Despesa", income: "Receita", transfer: "Transferência", refund: "Estorno" } as const;
export const FREQ_LABEL = { weekly: "Semanal", monthly: "Mensal", yearly: "Anual" } as const;

export const NW_TYPE_LABEL = {
  cash: "Dinheiro / reserva",
  investment: "Investimento",
  property: "Imóvel",
  vehicle: "Veículo",
  receivable: "Valor a receber",
  loan: "Empréstimo",
  financing: "Financiamento",
  card: "Cartão",
  other: "Outro",
} as const;

export const PAYMENT_METHODS = ["Pix", "Débito", "Cartão de crédito", "Dinheiro", "Boleto", "Transferência"];

/** "2026-12" → "2026-12-01"; inválido → null */
export function monthParam(v: string | undefined): string | null {
  return v && /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : null;
}
