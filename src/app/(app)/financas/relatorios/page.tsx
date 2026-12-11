import type { Metadata } from "next";
import { BarList, Columns } from "@/components/ui/charts";
import { List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addMonths, endOfMonth, formatMonth, startOfMonth, WEEKDAYS_SHORT } from "@/domain/dates";
import { dailyAverage, isRealized, spendingByWeekday, summarize } from "@/domain/finance";
import { formatCents, percent } from "@/domain/money";
import { monthParam } from "@/features/finance/labels";
import { toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { Category, FinancialAccount, Transaction } from "@/lib/types";
import { MonthNav } from "../month-nav";

export const metadata: Metadata = { title: "Relatórios financeiros" };

export default async function RelatoriosPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { supabase, today } = await getContext();
  const month = monthParam(mes) ?? startOfMonth(today);
  const end = endOfMonth(month);
  const prev = addMonths(month, -1);
  const from6 = addMonths(month, -5);
  const [txsRaw, categories, accounts] = await Promise.all([
    supabase.from("transactions").select("*").gte("occurred_on", from6).lte("occurred_on", end).then((r) => rows<Transaction>(r)),
    supabase.from("categories").select("*").then((r) => rows<Category>(r)),
    supabase.from("financial_accounts").select("id,name").then((r) => rows<Pick<FinancialAccount, "id" | "name">>(r)),
  ]);
  const txs = txsRaw.map(toTx);
  const cur = summarize(txs, month, end);
  const before = summarize(txs, prev, endOfMonth(prev));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const rootOf = (id: string | null) => {
    const c = id ? catMap.get(id) : undefined;
    return c?.parent_id ? catMap.get(c.parent_id) ?? c : c;
  };
  const rollup = (m: Map<string | null, number>) => {
    const out = new Map<string, number>();
    for (const [id, v] of m) {
      const name = rootOf(id)?.name ?? "Sem categoria";
      out.set(name, (out.get(name) ?? 0) + v);
    }
    return out;
  };
  const curCats = rollup(cur.byCategory);
  const prevCats = rollup(before.byCategory);
  const catRows = [...curCats].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);

  const monthTx = txsRaw.filter((t) => t.occurred_on >= month && t.occurred_on <= end && isRealized(t) && t.kind === "expense");
  const groupBy = (key: (t: Transaction) => string) => {
    const m = new Map<string, number>();
    for (const t of monthTx) m.set(key(t), (m.get(key(t)) ?? 0) + Number(t.amount_cents));
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const accName = new Map(accounts.map((a) => [a.id, a.name]));
  const byMethod = groupBy((t) => t.payment_method || "Não informado");
  const byAccount = groupBy((t) => accName.get(t.account_id) ?? "?");
  const byDesc = groupBy((t) => t.merchant || t.description).slice(0, 8);

  const essential = { yes: 0, no: 0, unknown: 0 };
  for (const [id, v] of cur.byCategory) {
    const c = rootOf(id);
    const e = id ? catMap.get(id)?.essential ?? c?.essential : null;
    if (e === true) essential.yes += v;
    else if (e === false) essential.no += v;
    else essential.unknown += v;
  }
  const deliveryNames = ["delivery", "alimentação fora"];
  const food = [...curCats].filter(([n]) => deliveryNames.includes(n.toLowerCase()));
  const foodPrev = [...prevCats].filter(([n]) => deliveryNames.includes(n.toLowerCase()));
  const weekday = spendingByWeekday(txs, month, end);
  const avg = dailyAverage(cur.netExpenseCents, month, end, today);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(from6, i));
  const history = months.map((m) => ({ m, s: summarize(txs, m, endOfMonth(m)) }));
  const diff = cur.netExpenseCents - before.netExpenseCents;

  return (
    <>
      <PageHeader title="Relatórios" subtitle="Valores por competência (data da compra). Transferências e pagamentos de fatura não entram." />
      <MonthNav month={month} path="/financas/relatorios" />
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Stat label="Despesas" value={formatCents(cur.netExpenseCents)} hint={before.netExpenseCents ? `${diff >= 0 ? "+" : "−"}${formatCents(Math.abs(diff))} vs. ${formatMonth(prev).split(" ")[0]}` : undefined} />
        <Stat label="Receitas" value={formatCents(cur.incomeCents)} />
        <Stat label="Taxa de poupança" value={cur.incomeCents ? `${percent(cur.balanceCents, cur.incomeCents)}%` : "—"} />
        <Stat label="Média por dia" value={formatCents(avg.cents)} />
      </div>

      <Section title="Por categoria (vs. mês anterior)">
        {catRows.length ? (
          <BarList
            items={catRows.map(([label, value]) => {
              const p = prevCats.get(label) ?? 0;
              return { label, value, hint: p ? `antes ${formatCents(p)}` : "novo", tone: p && value > p * 1.2 ? ("warn" as const) : ("ok" as const) };
            })}
            format={formatCents}
          />
        ) : (
          <Muted className="text-sm">Sem despesas no mês.</Muted>
        )}
      </Section>

      <Section title="Últimos 6 meses">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Columns items={history.map(({ m, s }) => ({ label: formatMonth(m).slice(0, 3), value: Math.round(s.netExpenseCents / 100) }))} format={(v) => `R$ ${v.toLocaleString("pt-BR")}`} />
          <List className="mt-4">
            {history.map(({ m, s }) => (
              <ListItem key={m}>
                <span className="flex-1 capitalize">{formatMonth(m)}</span>
                <span className="tabular text-accent">+{formatCents(s.incomeCents)}</span>
                <span className="tabular w-28 text-right">−{formatCents(s.netExpenseCents)}</span>
              </ListItem>
            ))}
          </List>
        </div>
      </Section>

      <div className="grid gap-x-8 sm:grid-cols-2">
        <Section title="Essenciais × não essenciais">
          <BarList
            items={[
              { label: "Essenciais", value: essential.yes },
              { label: "Não essenciais", value: essential.no, tone: "warn" as const },
              ...(essential.unknown ? [{ label: "Não classificados", value: essential.unknown, tone: "neutral" as const }] : []),
            ]}
            format={formatCents}
          />
        </Section>
        <Section title="Comer fora e delivery">
          {food.length ? (
            <BarList
              items={food.map(([label, value]) => ({ label, value, hint: foodPrev.find(([n]) => n === label) ? `antes ${formatCents(foodPrev.find(([n]) => n === label)![1])}` : undefined }))}
              format={formatCents}
            />
          ) : (
            <Muted className="text-sm">Nada registrado nas categorias Delivery / Alimentação fora.</Muted>
          )}
        </Section>
        <Section title="Por dia da semana">
          <Columns items={weekday.map((v, i) => ({ label: WEEKDAYS_SHORT[i], value: Math.max(0, v) }))} format={formatCents} />
        </Section>
        <Section title="Por forma de pagamento">
          <BarList items={byMethod.map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={formatCents} />
        </Section>
        <Section title="Por conta / cartão">
          <BarList items={byAccount.map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={formatCents} />
        </Section>
        <Section title="Maiores destinos">
          <BarList items={byDesc.map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={formatCents} />
        </Section>
      </div>
    </>
  );
}
