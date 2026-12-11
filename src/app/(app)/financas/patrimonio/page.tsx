import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { LineChart } from "@/components/ui/charts";
import { Dialog } from "@/components/ui/dialog";
import { Button, Empty, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { formatShort } from "@/domain/dates";
import { formatCents } from "@/domain/money";
import { archiveNetWorthItem } from "@/features/finance/actions";
import { NW_TYPE_LABEL } from "@/features/finance/labels";
import { NetWorthItemForm, ValuationForm } from "@/features/finance/more-forms";
import { loadAccountsWithBalances } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { NetWorthItem, NetWorthValuation } from "@/lib/types";

export const metadata: Metadata = { title: "Patrimônio" };

export default async function PatrimonioPage() {
  const { supabase, today } = await getContext();
  const [items, vals, { accounts }] = await Promise.all([
    supabase.from("net_worth_items").select("*").is("archived_at", null).order("created_at").then((r) => rows<NetWorthItem>(r)),
    supabase.from("net_worth_valuations").select("*").order("valued_on").then((r) => rows<NetWorthValuation>(r)),
    loadAccountsWithBalances(supabase),
  ]);
  const latest = (id: string, on = "9999-12-31") => [...vals].reverse().find((v) => v.item_id === id && v.valued_on <= on);
  const sign = (i: NetWorthItem) => (i.kind === "asset" ? 1 : -1);
  const itemsTotal = (on?: string) => items.reduce((a, i) => a + sign(i) * Number(latest(i.id, on)?.value_cents ?? 0), 0);

  const activeAcc = accounts.filter((a) => !a.archived_at);
  const accAssets = activeAcc.filter((a) => a.kind !== "credit_card" && a.balance_cents > 0).reduce((s, a) => s + a.balance_cents, 0);
  const accLiab = activeAcc.reduce((s, a) => s + (a.balance_cents < 0 ? -a.balance_cents : 0), 0);
  const assets = items.filter((i) => i.kind === "asset").reduce((a, i) => a + Number(latest(i.id)?.value_cents ?? 0), 0) + accAssets;
  const liabilities = items.filter((i) => i.kind === "liability").reduce((a, i) => a + Number(latest(i.id)?.value_cents ?? 0), 0) + accLiab;

  const dates = [...new Set(vals.filter((v) => items.some((i) => i.id === v.item_id)).map((v) => v.valued_on))].sort();
  const points = dates.map((d) => ({ x: d, label: formatShort(d, true), y: Math.round(itemsTotal(d) / 100) }));

  const render = (i: NetWorthItem) => {
    const v = latest(i.id);
    return (
      <ListItem key={i.id} className="flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="truncate">{i.name}</div>
          <Muted className="text-xs">
            {NW_TYPE_LABEL[i.type as keyof typeof NW_TYPE_LABEL] ?? i.type}
            {i.institution ? ` · ${i.institution}` : ""}
            {v ? ` · atualizado em ${formatShort(v.valued_on, true)}` : " · sem valor"}
          </Muted>
        </div>
        <span className="tabular">{v ? formatCents(Number(v.value_cents)) : "—"}</span>
        <Dialog title={`Atualizar valor · ${i.name}`} trigger={<Button variant="outline" size="sm">Atualizar</Button>}>
          <ValuationForm itemId={i.id} today={today} />
        </Dialog>
        <Dialog title="Editar item" trigger={<Button variant="ghost" size="sm">Editar</Button>}>
          <NetWorthItemForm item={i} today={today} />
        </Dialog>
        <ActionButton action={archiveNetWorthItem.bind(null, i.id)} confirm="Arquivar este item?">
          Arquivar
        </ActionButton>
      </ListItem>
    );
  };

  return (
    <>
      <PageHeader
        title="Patrimônio"
        subtitle="Bens, investimentos e dívidas. Atualize os valores de tempos em tempos."
        actions={
          <Dialog title="Novo item" trigger={<Button size="sm">Adicionar</Button>}>
            <NetWorthItemForm today={today} />
          </Dialog>
        }
      />
      <div className="mb-8 grid grid-cols-3 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Ativos" value={formatCents(assets)} />
        <Stat label="Dívidas" value={formatCents(liabilities)} />
        <Stat label="Patrimônio líquido" value={<span className={assets - liabilities < 0 ? "text-danger" : undefined}>{formatCents(assets - liabilities)}</span>} />
      </div>
      <Muted className="-mt-5 mb-8 block text-xs">
        Inclui automaticamente os saldos das contas ({formatCents(accAssets)}) e o que está em aberto nos cartões ({formatCents(accLiab)}).
      </Muted>
      {points.length >= 2 ? (
        <Section title="Evolução (itens cadastrados)">
          <LineChart points={points} label="Evolução do patrimônio" format={(v) => `R$ ${v.toLocaleString("pt-BR")}`} />
        </Section>
      ) : null}
      {items.length ? (
        <>
          <Section title="Bens e investimentos">
            <List>{items.filter((i) => i.kind === "asset").map(render)}</List>
          </Section>
          {items.some((i) => i.kind === "liability") ? (
            <Section title="Dívidas">
              <List>{items.filter((i) => i.kind === "liability").map(render)}</List>
            </Section>
          ) : null}
        </>
      ) : (
        <Empty title="Nenhum item cadastrado">Adicione investimentos, imóveis, veículos, valores a receber, empréstimos e financiamentos.</Empty>
      )}
    </>
  );
}
