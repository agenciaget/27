import type { Metadata } from "next";
import Link from "next/link";
import { Badge, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { formatShort } from "@/domain/dates";
import { normalizeStart, periodLabel, previousStart, SLUG_OF, type Period } from "@/features/misc/review";
import { getContext, rows } from "@/lib/session";
import type { Review } from "@/lib/types";

export const metadata: Metadata = { title: "Revisões" };

export default async function RevisoesPage() {
  const { supabase, today } = await getContext();
  const reviews = await supabase.from("reviews").select("*").order("period_start", { ascending: false }).then((r) => rows<Review>(r));
  const has = (p: Period, s: string) => reviews.find((r) => r.period === p && r.period_start === s);
  const suggestions: { period: Period; start: string; note: string }[] = [];
  const week = normalizeStart("week", today);
  suggestions.push({ period: "week", start: week, note: "semana atual" });
  suggestions.push({ period: "week", start: previousStart("week", week), note: "semana passada" });
  const month = normalizeStart("month", today);
  suggestions.push({ period: "month", start: month, note: "mês atual" });
  suggestions.push({ period: "month", start: previousStart("month", month), note: "mês passado" });
  suggestions.push({ period: "year", start: normalizeStart("year", today), note: "ano atual" });

  return (
    <>
      <PageHeader title="Revisões" subtitle="Um momento para olhar o período, sem culpa, e decidir o próximo passo." />
      <Section title="Fazer agora">
        <List>
          {suggestions.map((s) => {
            const r = has(s.period, s.start);
            return (
              <ListItem key={s.period + s.start}>
                <Link href={`/revisoes/${SLUG_OF[s.period]}/${s.start}`} className="min-w-0 flex-1">
                  <div className="truncate">{periodLabel(s.period, s.start)}</div>
                  <Muted className="text-xs">{s.note}</Muted>
                </Link>
                {r ? <Badge tone="ok">Feita</Badge> : <Badge>Pendente</Badge>}
              </ListItem>
            );
          })}
        </List>
      </Section>
      {reviews.length ? (
        <Section title="Revisões salvas">
          <List>
            {reviews.map((r) => (
              <ListItem key={r.id}>
                <Link href={`/revisoes/${SLUG_OF[r.period]}/${r.period_start}`} className="min-w-0 flex-1">
                  <div className="truncate">{periodLabel(r.period, r.period_start)}</div>
                  <Muted className="text-xs">atualizada em {formatShort(r.updated_at.slice(0, 10), true)}</Muted>
                </Link>
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}
