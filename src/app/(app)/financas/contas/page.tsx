import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Bar, Button, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { formatCents } from "@/domain/money";
import { AccountForm } from "@/features/finance/more-forms";
import { TransferForm } from "@/features/finance/forms";
import { ACCOUNT_KIND_LABEL } from "@/features/finance/labels";
import { loadAccountsWithBalances, loadFormData } from "@/lib/finance-data";
import { getContext } from "@/lib/session";

export const metadata: Metadata = { title: "Contas e cartões" };

export default async function ContasPage() {
  const { supabase, today } = await getContext();
  const [{ accounts }, form] = await Promise.all([loadAccountsWithBalances(supabase), loadFormData(supabase)]);
  const active = accounts.filter((a) => !a.archived_at);
  const archived = accounts.filter((a) => a.archived_at);
  const regular = active.filter((a) => a.kind !== "credit_card");
  const cards = active.filter((a) => a.kind === "credit_card");
  const total = regular.reduce((s, a) => s + a.balance_cents, 0);
  const debt = cards.reduce((s, a) => s + Math.max(0, -a.balance_cents), 0);

  return (
    <>
      <PageHeader
        title="Contas e cartões"
        actions={
          <>
            <Dialog title="Transferência / pagar fatura" trigger={<Button variant="outline" size="sm">Transferir</Button>}>
              <TransferForm accounts={form.accounts} today={today} />
            </Dialog>
            <Dialog title="Nova conta ou cartão" trigger={<Button size="sm">Adicionar</Button>}>
              <AccountForm accounts={form.accounts} />
            </Dialog>
          </>
        }
      />
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Saldo em contas" value={formatCents(total)} />
        <Stat label="Em aberto nos cartões" value={formatCents(debt)} hint="compras ainda não pagas" />
      </div>
      <Section title="Contas">
        <List>
          {regular.map((a) => (
            <ListItem key={a.id}>
              <Link href={`/financas/contas/${a.id}`} className="min-w-0 flex-1">
                <div className="truncate">{a.name}</div>
                <Muted className="text-xs">
                  {ACCOUNT_KIND_LABEL[a.kind]}
                  {a.institution ? ` · ${a.institution}` : ""}
                </Muted>
              </Link>
              <span className={`tabular ${a.balance_cents < 0 ? "text-danger" : ""}`}>{formatCents(a.balance_cents)}</span>
            </ListItem>
          ))}
        </List>
      </Section>
      <Section title="Cartões de crédito">
        {cards.length ? (
          <List>
            {cards.map((c) => {
              const used = Math.max(0, -c.balance_cents);
              const limit = c.credit_limit_cents ? Number(c.credit_limit_cents) : null;
              return (
                <ListItem key={c.id} className="flex-wrap">
                  <Link href={`/financas/contas/${c.id}`} className="min-w-0 flex-1">
                    <div className="truncate">{c.name}</div>
                    <Muted className="text-xs">
                      fecha dia {c.closing_day} · vence dia {c.due_day}
                    </Muted>
                  </Link>
                  <div className="w-40 text-right">
                    <div className="tabular text-sm">{formatCents(used)}</div>
                    {limit ? (
                      <>
                        <Bar value={used} max={limit} tone={used > limit * 0.9 ? "danger" : used > limit * 0.7 ? "warn" : "ok"} />
                        <Muted className="text-[11px]">disponível {formatCents(Math.max(0, limit - used))}</Muted>
                      </>
                    ) : null}
                  </div>
                </ListItem>
              );
            })}
          </List>
        ) : (
          <Muted className="text-sm">Nenhum cartão cadastrado. Cadastre com dia de fechamento e vencimento para controlar faturas e parcelas.</Muted>
        )}
      </Section>
      {archived.length ? (
        <Section title="Arquivadas">
          <List>
            {archived.map((a) => (
              <ListItem key={a.id}>
                <Link href={`/financas/contas/${a.id}`} className="min-w-0 flex-1 text-muted">
                  {a.name}
                </Link>
                <span className="tabular text-muted">{formatCents(a.balance_cents)}</span>
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}
