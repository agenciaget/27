import { describe, expect, it } from "vitest";
import {
  accountBalance,
  buildInstallments,
  dailyAverage,
  futureCommitments,
  invoiceDueDate,
  invoiceMonthFor,
  invoiceSummary,
  recurringDates,
  spendingByWeekday,
  summarize,
  type Tx,
} from "./finance";
import { centsToInput, formatCents, parseMoneyToCents, splitInstallments } from "./money";

const CHECKING = "checking";
const CARD = "card";
const SAVINGS = "savings";
const card = { closing_day: 5, due_day: 12 };

let seq = 0;
function tx(p: Partial<Tx> & Pick<Tx, "kind" | "amount_cents" | "account_id">): Tx {
  return {
    id: `t${++seq}`,
    to_account_id: null,
    category_id: null,
    occurred_on: "2027-03-10",
    status: "settled",
    invoice_month: null,
    refund_of_id: null,
    ...p,
  };
}

describe("dinheiro", () => {
  it("interpreta formatos brasileiros e internacionais", () => {
    expect(parseMoneyToCents("1.234,56")).toBe(123456);
    expect(parseMoneyToCents("R$ 9,90")).toBe(990);
    expect(parseMoneyToCents("1234.56")).toBe(123456);
    expect(parseMoneyToCents("12")).toBe(1200);
    expect(parseMoneyToCents("1.234")).toBe(123400);
    expect(parseMoneyToCents("0,5")).toBe(50);
    expect(parseMoneyToCents("abc")).toBeNull();
    expect(parseMoneyToCents("1,234")).toBeNull(); // 3 casas decimais é ambíguo
  });

  it("formata em reais", () => {
    expect(formatCents(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(centsToInput(990)).toBe("9,90");
  });

  it("parcelas somam exatamente o total", () => {
    expect(splitInstallments(10000, 3)).toEqual([3334, 3333, 3333]);
    for (const [t, n] of [[999, 7], [120000, 12], [1, 1], [100001, 10]] as const) {
      expect(splitInstallments(t, n).reduce((a, b) => a + b, 0)).toBe(t);
    }
  });
});

describe("fatura do cartão", () => {
  it("compra antes do fechamento cai na fatura do mês", () => {
    expect(invoiceMonthFor("2027-03-04", 5)).toBe("2027-03-01");
  });
  it("compra no dia do fechamento ou depois vai para a próxima", () => {
    expect(invoiceMonthFor("2027-03-05", 5)).toBe("2027-04-01");
    expect(invoiceMonthFor("2027-12-20", 5)).toBe("2028-01-01");
  });
  it("fechamento no dia 31 em fevereiro usa o último dia do mês", () => {
    expect(invoiceMonthFor("2027-02-27", 31)).toBe("2027-02-01");
    expect(invoiceMonthFor("2027-02-28", 31)).toBe("2027-03-01");
  });
  it("vencimento no mês seguinte quando o dia de vencimento é menor que o de fechamento", () => {
    expect(invoiceDueDate("2027-03-01", { closing_day: 25, due_day: 5 })).toBe("2027-04-05");
    expect(invoiceDueDate("2027-03-01", card)).toBe("2027-03-12");
  });
  it("parcelamento distribui nas faturas seguintes", () => {
    const inst = buildInstallments(120000, 3, "2027-03-10", card);
    expect(inst.map((i) => i.invoice_month)).toEqual(["2027-04-01", "2027-05-01", "2027-06-01"]);
    expect(inst.map((i) => i.amount_cents)).toEqual([40000, 40000, 40000]);
    expect(inst[0].due_date).toBe("2027-04-12");
  });
});

describe("regra essencial: sem duplicidade", () => {
  it("despesa em dinheiro conta uma vez", () => {
    const s = summarize([tx({ kind: "expense", amount_cents: 5000, account_id: CHECKING })], "2027-03-01", "2027-03-31");
    expect(s.netExpenseCents).toBe(5000);
  });

  it("compra no cartão + pagamento da fatura = UMA despesa", () => {
    const purchase = tx({ kind: "expense", amount_cents: 30000, account_id: CARD, occurred_on: "2027-03-10" });
    const payment = tx({
      kind: "transfer",
      amount_cents: 30000,
      account_id: CHECKING,
      to_account_id: CARD,
      occurred_on: "2027-03-28",
      invoice_month: "2027-04-01",
    });
    const s = summarize([purchase, payment], "2027-03-01", "2027-03-31");
    expect(s.netExpenseCents).toBe(30000);
    expect(s.incomeCents).toBe(0);
    // saldos: conta corrente saiu 300, cartão zerou a dívida
    expect(accountBalance(CHECKING, 100000, [purchase, payment])).toBe(70000);
    expect(accountBalance(CARD, 0, [purchase, payment])).toBe(0);
  });

  it("transferência entre contas próprias não altera receitas nem despesas", () => {
    const t = tx({ kind: "transfer", amount_cents: 20000, account_id: CHECKING, to_account_id: SAVINGS });
    const s = summarize([t], "2027-03-01", "2027-03-31");
    expect(s.expenseCents).toBe(0);
    expect(s.incomeCents).toBe(0);
    expect(accountBalance(CHECKING, 50000, [t])).toBe(30000);
    expect(accountBalance(SAVINGS, 0, [t])).toBe(20000);
  });

  it("compra parcelada é despesa uma vez (competência) e parcelas viram compromissos", () => {
    const purchase = tx({ kind: "expense", amount_cents: 120000, account_id: CARD });
    const inst = buildInstallments(120000, 12, purchase.occurred_on, card).map((i) => ({ ...i, account_id: CARD }));
    expect(summarize([purchase], "2027-03-01", "2027-03-31").netExpenseCents).toBe(120000);
    expect(summarize([purchase], "2027-04-01", "2027-04-30").netExpenseCents).toBe(0);
    const future = futureCommitments(inst, "2027-04-01");
    expect([...future.values()].reduce((a, b) => a + b, 0)).toBe(110000);
  });

  it("estorno abate a categoria da despesa original", () => {
    const original = tx({ kind: "expense", amount_cents: 10000, account_id: CARD, category_id: "roupas" });
    const refund = tx({ kind: "refund", amount_cents: 4000, account_id: CARD, refund_of_id: original.id });
    const s = summarize([original, refund], "2027-03-01", "2027-03-31");
    expect(s.netExpenseCents).toBe(6000);
    expect(s.byCategory.get("roupas")).toBe(6000);
  });

  it("cancelados e previstos não contam como realizados", () => {
    const s = summarize(
      [
        tx({ kind: "expense", amount_cents: 1000, account_id: CHECKING, status: "canceled" }),
        tx({ kind: "expense", amount_cents: 2000, account_id: CHECKING, status: "planned" }),
      ],
      "2027-03-01",
      "2027-03-31",
    );
    expect(s.netExpenseCents).toBe(0);
  });

  it("totais por categoria e período", () => {
    const txs = [
      tx({ kind: "expense", amount_cents: 1000, account_id: CHECKING, category_id: "mercado", occurred_on: "2027-03-01" }),
      tx({ kind: "expense", amount_cents: 2500, account_id: CHECKING, category_id: "mercado", occurred_on: "2027-03-31" }),
      tx({ kind: "expense", amount_cents: 999, account_id: CHECKING, category_id: "delivery", occurred_on: "2027-04-01" }),
      tx({ kind: "income", amount_cents: 500000, account_id: CHECKING, occurred_on: "2027-03-05" }),
    ];
    const s = summarize(txs, "2027-03-01", "2027-03-31");
    expect(s.byCategory.get("mercado")).toBe(3500);
    expect(s.byCategory.has("delivery")).toBe(false);
    expect(s.balanceCents).toBe(500000 - 3500);
  });
});

describe("resumo de fatura", () => {
  it("fatura paga quando transferências cobrem o total", () => {
    const inst = [
      { account_id: CARD, invoice_month: "2027-04-01", amount_cents: 30000 },
      { account_id: CARD, invoice_month: "2027-04-01", amount_cents: 5000 },
    ];
    const payment = tx({ kind: "transfer", amount_cents: 35000, account_id: CHECKING, to_account_id: CARD, invoice_month: "2027-04-01" });
    const s = invoiceSummary(CARD, "2027-04-01", inst, [payment], "2027-04-05", "2027-04-10");
    expect(s.totalCents).toBe(35000);
    expect(s.status).toBe("paid");
    expect(s.openCents).toBe(0);
  });
  it("estorno no cartão reduz a fatura", () => {
    const inst = [{ account_id: CARD, invoice_month: "2027-04-01", amount_cents: 30000 }];
    const refund = tx({ kind: "refund", amount_cents: 10000, account_id: CARD, invoice_month: "2027-04-01" });
    const s = invoiceSummary(CARD, "2027-04-01", inst, [refund], "2027-04-05", "2027-04-01");
    expect(s.totalCents).toBe(20000);
    expect(s.status).toBe("open");
  });
});

describe("análises", () => {
  it("média diária usa só os dias decorridos", () => {
    expect(dailyAverage(31000, "2027-03-01", "2027-03-31", "2027-03-10")).toEqual({ cents: 3100, days: 10 });
    expect(dailyAverage(31000, "2027-03-01", "2027-03-31", "2027-05-01").days).toBe(31);
  });
  it("gastos por dia da semana", () => {
    const out = spendingByWeekday(
      [tx({ kind: "expense", amount_cents: 700, account_id: CHECKING, occurred_on: "2027-03-14" })], // domingo
      "2027-03-01",
      "2027-03-31",
    );
    expect(out[0]).toBe(700);
  });
  it("recorrência mensal mantém o dia e respeita meses curtos", () => {
    expect(
      recurringDates({ frequency: "monthly", start_date: "2027-01-31", end_date: null }, "2027-01-01", "2027-04-30"),
    ).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
});
