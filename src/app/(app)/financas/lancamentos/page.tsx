import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { AutoOpen } from "@/components/ui/auto-open";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, Input, List, ListItem, Muted, PageHeader, Section, Select } from "@/components/ui/primitives";
import { endOfMonth, formatLong, startOfMonth } from "@/domain/dates";
import { summarize } from "@/domain/finance";
import { formatCents } from "@/domain/money";
import { deleteTransaction, setTransactionStatus } from "@/features/finance/actions";
import { TransactionForm, TransferForm } from "@/features/finance/forms";
import { monthParam, TX_STATUS_LABEL } from "@/features/finance/labels";
import { loadFormData, toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { Transaction } from "@/lib/types";
import { MonthNav } from "../month-nav";

export const metadata: Metadata = { title: "Lançamentos" };

type SP = { mes?: string; conta?: string; cat?: string; tipo?: string; status?: string; q?: string; novo?: string };

export default async function LancamentosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const raw = await searchParams;
  const isId = (v?: string) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);
  const sp = { ...raw, conta: isId(raw.conta), cat: isId(raw.cat) };
  const { supabase, today } = await getContext();
  const month = monthParam(sp.mes) ?? startOfMonth(today);
  const monthEnd = endOfMonth(month);
  const form = await loadFormData(supabase);

  let q = supabase.from("transactions").select("*").gte("occurred_on", month).lte("occurred_on", monthEnd);
  if (sp.conta) q = q.or(`account_id.eq.${sp.conta},to_account_id.eq.${sp.conta}`);
  if (sp.cat) q = q.eq("category_id", sp.cat);
  if (sp.tipo && ["expense", "income", "transfer", "refund"].includes(sp.tipo)) q = q.eq("kind", sp.tipo);
  if (sp.status && ["planned", "pending", "settled", "canceled"].includes(sp.status)) q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("description", `%${sp.q.replace(/[%_]/g, "")}%`);
  const txs = await q.order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).then((r) => rows<Transaction>(r));

  const accMap = new Map(form.accounts.map((a) => [a.id, a]));
  const allAccounts = await supabase.from("financial_accounts").select("id,name").then((r) => rows<{ id: string; name: string }>(r));
  for (const a of allAccounts) if (!accMap.has(a.id)) accMap.set(a.id, { ...a, kind: "other", closing_day: null, due_day: null });
  const catMap = new Map(form.categories.map((c) => [c.id, c]));
  const sum = summarize(txs.map(toTx), month, monthEnd);

  const days = new Map<string, Transaction[]>();
  for (const t of txs) days.set(t.occurred_on, [...(days.get(t.occurred_on) ?? []), t]);
  const novo = sp.novo === "expense" || sp.novo === "income" ? sp.novo : null;
  const filters = { conta: sp.conta, cat: sp.cat, tipo: sp.tipo, status: sp.status, q: sp.q };

  return (
    <>
      {novo ? (
        <AutoOpen title={novo === "income" ? "Nova receita" : "Nova despesa"}>
          <TransactionForm kind={novo} accounts={form.accounts} categories={form.categories} history={form.history} today={today} />
        </AutoOpen>
      ) : null}
      <PageHeader
        title="Lançamentos"
        actions={
          <>
            <Dialog title="Transferência / pagar fatura" trigger={<Button variant="outline" size="sm">Transferir</Button>}>
              <TransferForm accounts={form.accounts} today={today} />
            </Dialog>
            <Dialog title="Novo lançamento" trigger={<Button size="sm">Novo</Button>}>
              <TransactionForm accounts={form.accounts} categories={form.categories} history={form.history} today={today} />
            </Dialog>
          </>
        }
      />
      <MonthNav month={month} path="/financas/lancamentos" params={filters} />

      <form className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-5" action="/financas/lancamentos">
        <input type="hidden" name="mes" value={month.slice(0, 7)} />
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Buscar descrição" className="col-span-2 sm:col-span-1" />
        <Select name="conta" defaultValue={sp.conta ?? ""}>
          <option value="">Todas as contas</option>
          {form.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <Select name="cat" defaultValue={sp.cat ?? ""}>
          <option value="">Todas as categorias</option>
          {form.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select name="tipo" defaultValue={sp.tipo ?? ""}>
          <option value="">Todos os tipos</option>
          <option value="expense">Despesas</option>
          <option value="income">Receitas</option>
          <option value="refund">Estornos</option>
          <option value="transfer">Transferências</option>
        </Select>
        <div className="flex gap-2">
          <Select name="status" defaultValue={sp.status ?? ""}>
            <option value="">Qualquer status</option>
            <option value="settled">Pagos</option>
            <option value="pending">Pendentes</option>
            <option value="planned">Previstos</option>
            <option value="canceled">Cancelados</option>
          </Select>
          <Button type="submit" variant="outline">
            Filtrar
          </Button>
        </div>
      </form>

      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>
          Receitas <strong className="tabular text-accent">{formatCents(sum.incomeCents)}</strong>
        </span>
        <span>
          Despesas <strong className="tabular">{formatCents(sum.netExpenseCents)}</strong>
        </span>
        <span>
          Resultado <strong className="tabular">{formatCents(sum.balanceCents)}</strong>
        </span>
        <Muted className="text-xs">(sem previstos e cancelados; transferências não entram)</Muted>
      </div>

      {txs.length === 0 ? (
        <Empty title="Nenhum lançamento encontrado">Ajuste os filtros ou registre um novo lançamento.</Empty>
      ) : (
        [...days.entries()].map(([day, list]) => (
          <Section key={day} title={formatLong(day)}>
            <List>
              {list.map((t) => {
                const acc = accMap.get(t.account_id);
                const to = t.to_account_id ? accMap.get(t.to_account_id) : null;
                const cat = t.category_id ? catMap.get(t.category_id) : null;
                const sign = t.kind === "income" || t.kind === "refund" ? "+" : t.kind === "transfer" ? "" : "−";
                const color = t.kind === "income" || t.kind === "refund" ? "text-accent" : t.kind === "transfer" ? "text-muted" : "";
                return (
                  <ListItem key={t.id} className={t.status === "canceled" ? "opacity-50" : undefined}>
                    <div className="min-w-0 flex-1">
                      <div className={t.status === "canceled" ? "truncate line-through" : "truncate"}>{t.description}</div>
                      <Muted className="text-xs">
                        {t.kind === "transfer" ? `${acc?.name ?? "?"} → ${to?.name ?? "?"}` : `${cat?.name ?? "Sem categoria"} · ${acc?.name ?? "?"}`}
                        {t.installments_count > 1 ? ` · ${t.installments_count}x de ${formatCents(Math.floor(Number(t.amount_cents) / t.installments_count))}` : ""}
                        {t.kind === "refund" ? " · estorno" : ""}
                      </Muted>
                    </div>
                    {t.status !== "settled" ? <Badge tone={t.status === "planned" ? "info" : t.status === "pending" ? "warn" : "neutral"}>{TX_STATUS_LABEL[t.status]}</Badge> : null}
                    <span className={`tabular shrink-0 ${color}`}>
                      {sign}
                      {formatCents(Number(t.amount_cents))}
                    </span>
                    <details className="relative shrink-0">
                      <summary className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-lg text-muted hover:bg-surface-2" aria-label="Ações">
                        ⋯
                      </summary>
                      <div className="absolute right-0 z-20 mt-1 flex w-48 flex-col gap-0.5 rounded-xl border border-line bg-surface p-1 shadow-lg">
                        {t.kind !== "transfer" ? (
                          <Dialog title="Editar lançamento" trigger={<Button variant="ghost" size="sm" className="w-full justify-start">Editar</Button>}>
                            <TransactionForm tx={t} accounts={form.accounts} categories={form.categories} history={form.history} today={today} />
                          </Dialog>
                        ) : null}
                        {t.status === "planned" || t.status === "pending" ? (
                          <ActionButton action={setTransactionStatus.bind(null, t.id, "settled")} className="w-full justify-start">
                            Confirmar / pago
                          </ActionButton>
                        ) : null}
                        {t.status === "settled" && t.kind !== "transfer" ? (
                          <ActionButton action={setTransactionStatus.bind(null, t.id, "pending")} className="w-full justify-start">
                            Marcar pendente
                          </ActionButton>
                        ) : null}
                        {t.kind === "expense" && t.status !== "canceled" ? (
                          <Dialog title="Registrar estorno" trigger={<Button variant="ghost" size="sm" className="w-full justify-start">Estorno</Button>}>
                            <TransactionForm refundOf={t} accounts={form.accounts} categories={form.categories} today={today} />
                          </Dialog>
                        ) : null}
                        {t.status !== "canceled" ? (
                          <ActionButton action={setTransactionStatus.bind(null, t.id, "canceled")} confirm="Cancelar este lançamento? Ele deixa de contar nos totais." className="w-full justify-start">
                            Cancelar
                          </ActionButton>
                        ) : (
                          <ActionButton action={setTransactionStatus.bind(null, t.id, "settled")} className="w-full justify-start">
                            Reativar
                          </ActionButton>
                        )}
                        <ActionButton action={deleteTransaction.bind(null, t.id)} confirm="Excluir definitivamente?" className="w-full justify-start text-danger">
                          Excluir
                        </ActionButton>
                      </div>
                    </details>
                  </ListItem>
                );
              })}
            </List>
          </Section>
        ))
      )}
    </>
  );
}
