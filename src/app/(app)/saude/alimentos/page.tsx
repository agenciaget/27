import type { Metadata } from "next";
import Link from "next/link";
import { AutoOpen } from "@/components/ui/auto-open";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, Input, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { PREP_LABEL, SOURCE_LABEL } from "@/features/health/labels";
import { LabelFoodForm } from "@/features/health/forms";
import { UsdaSearch } from "@/features/health/usda-search";
import { getContext, rows } from "@/lib/session";
import type { FoodItem } from "@/lib/types";

export const metadata: Metadata = { title: "Alimentos" };

export default async function AlimentosPage({ searchParams }: { searchParams: Promise<{ q?: string; novo?: string }> }) {
  const { q, novo } = await searchParams;
  const { supabase } = await getContext();
  const term = (q ?? "").trim();
  const [results, mine] = await Promise.all([
    term.length >= 2 ? supabase.rpc("search_foods", { q: term, lim: 60 }).then((r) => rows<FoodItem>(r)) : Promise.resolve([] as FoodItem[]),
    supabase.from("food_items").select("*").not("user_id", "is", null).is("archived_at", null).order("name").then((r) => rows<FoodItem>(r)),
  ]);

  const row = (f: FoodItem) => (
    <ListItem key={f.id}>
      <Link href={`/saude/alimentos/${f.id}`} className="min-w-0 flex-1">
        <div className="truncate">
          {f.name}
          {f.brand ? <span className="text-muted"> · {f.brand}</span> : null}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Badge>{SOURCE_LABEL[f.source]}</Badge>
          {f.preparation ? <span>{PREP_LABEL[f.preparation]}</span> : null}
          {f.kcal === null ? <span className="text-warn">kcal indisponível</span> : <span className="tabular">{Math.round(Number(f.kcal))} kcal/100 {f.base_unit}</span>}
        </div>
      </Link>
    </ListItem>
  );

  return (
    <>
      <PageHeader
        title="Alimentos"
        subtitle="Base TACO (Unicamp, 4ª ed.) + seus alimentos. Toda informação mostra a fonte."
        actions={
          <Dialog title="Cadastrar pelo rótulo" trigger={<Button>Pelo rótulo</Button>}>
            <LabelFoodForm />
          </Dialog>
        }
      />
      <form className="mb-8 flex gap-2">
        <Input name="q" defaultValue={term} placeholder="Buscar (ex.: feijão carioca cozido)" />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </form>
      {term.length >= 2 ? (
        <Section title={`Resultados (${results.length})`}>
          {results.length ? <List>{results.map(row)}</List> : <Muted>Nada encontrado. Tente outro termo, o USDA ou o rótulo.</Muted>}
        </Section>
      ) : null}
      <Section title="Meus alimentos">
        {mine.length ? (
          <List>{mine.map(row)}</List>
        ) : (
          <Empty title="Nenhum alimento próprio">Cadastre produtos de marca pelo rótulo ou importe do USDA.</Empty>
        )}
      </Section>
      <Section title="USDA FoodData Central (complementar)">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <UsdaSearch />
        </div>
      </Section>
      {novo ? (
        <AutoOpen title="Cadastrar pelo rótulo">
          <LabelFoodForm />
        </AutoOpen>
      ) : null}
    </>
  );
}
