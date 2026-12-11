import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { archiveFood, deletePortion } from "@/features/health/actions";
import { FoodEditForm } from "@/features/health/food-edit-form";
import { PREP_LABEL, SOURCE_LABEL } from "@/features/health/labels";
import { PortionForm } from "@/features/health/forms";
import { getContext, one, rows } from "@/lib/session";
import type { FoodItem, FoodPortion } from "@/lib/types";

export const metadata: Metadata = { title: "Alimento" };

const FIELDS: [keyof FoodItem, string, string][] = [
  ["kcal", "Energia", "kcal"],
  ["protein_g", "Proteínas", "g"],
  ["carb_g", "Carboidratos", "g"],
  ["fat_g", "Gorduras", "g"],
  ["fiber_g", "Fibras", "g"],
  ["sodium_mg", "Sódio", "mg"],
];

export default async function FoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getContext();
  const food = one<FoodItem>(await supabase.from("food_items").select("*").eq("id", id).maybeSingle());
  if (!food) notFound();
  const [portions, original] = await Promise.all([
    supabase.from("food_portions").select("*").eq("food_id", id).order("amount").then((r) => rows<FoodPortion>(r)),
    food.based_on_id ? supabase.from("food_items").select("id,name,source,source_ref").eq("id", food.based_on_id).maybeSingle().then((r) => r.data as FoodItem | null) : null,
  ]);
  const isMine = food.user_id === user.id;

  return (
    <>
      <PageHeader
        title={food.name}
        subtitle={food.category ?? undefined}
        actions={
          <Dialog title={isMine ? "Editar valores" : "Corrigir valores"} trigger={<Button variant="outline" size="sm">{isMine ? "Editar" : "Corrigir"}</Button>}>
            <FoodEditForm food={food} />
          </Dialog>
        }
      />
      <div className="mb-6 flex flex-wrap gap-1.5">
        <Badge>{SOURCE_LABEL[food.source]}{food.source_ref ? ` #${food.source_ref}` : ""}</Badge>
        {food.preparation ? <Badge>{PREP_LABEL[food.preparation]}</Badge> : null}
        {food.is_user_edited ? <Badge tone="warn">editado pelo usuário</Badge> : null}
      </div>
      {food.source_note ? <p className="mb-4 text-sm text-muted">{food.source_note}</p> : null}
      {original ? (
        <p className="mb-4 text-sm text-muted">
          Cópia editada de <Link href={`/saude/alimentos/${original.id}`} className="text-accent">{original.name}</Link>.
        </p>
      ) : null}
      {food.source === "taco" ? (
        <p className="mb-6 text-xs text-faint">
          Fonte: NEPA/UNICAMP. Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed. revisada e ampliada, 2011. Valores por 100 g de parte comestível.
        </p>
      ) : null}

      <Section title={`Composição por 100 ${food.base_unit}`}>
        <List>
          {FIELDS.map(([k, label, unit]) => {
            const v = food[k] as number | null;
            return (
              <ListItem key={k}>
                <span className="flex-1">{label}</span>
                <span className="tabular">
                  {v === null ? <span className="text-warn">indisponível na fonte</span> : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${unit}`}
                  {food.trace_fields.includes(k as string) ? <span className="ml-2 text-xs text-faint">(traço)</span> : null}
                </span>
              </ListItem>
            );
          })}
        </List>
      </Section>

      <Section title="Medidas caseiras">
        <List className="mb-4">
          {portions.map((p) => (
            <ListItem key={p.id}>
              <span className="flex-1">{p.label}</span>
              <span className="tabular text-sm text-muted">
                {Number(p.amount)} {food.base_unit} · {p.source === "label" ? "rótulo" : p.source === "user" ? "medido" : p.source.toUpperCase()}
              </span>
              {p.user_id ? (
                <ActionButton action={deletePortion.bind(null, p.id)} size="icon" title="Remover">
                  <Trash2 size={15} />
                </ActionButton>
              ) : null}
            </ListItem>
          ))}
          {!portions.length ? (
            <ListItem>
              <Muted>
                Nenhuma medida cadastrada. Unidades como fatia ou colher variam de peso — cadastre a sua (pesando ou pelo rótulo) para usá-la no diário.
              </Muted>
            </ListItem>
          ) : null}
        </List>
        <PortionForm foodId={food.id} unit={food.base_unit} />
      </Section>

      {isMine ? (
        <div className="mt-10 border-t border-line pt-6">
          <ActionButton action={archiveFood.bind(null, food.id)} variant="danger" confirm="Arquivar este alimento? Registros antigos continuam intactos.">
            Arquivar alimento
          </ActionButton>
        </div>
      ) : null}
    </>
  );
}
