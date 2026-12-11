import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { ExerciseForm } from "@/features/training/forms";
import { getContext, rows } from "@/lib/session";
import type { Exercise } from "@/lib/types";

export const metadata: Metadata = { title: "Exercícios" };

export default async function ExerciciosPage() {
  const { supabase, profile } = await getContext();
  const exercises = await supabase.from("exercises").select("*").is("archived_at", null).order("name").then((r) => rows<Exercise>(r));
  const groups = new Map<string, Exercise[]>();
  for (const e of exercises) {
    const g = e.muscle_group || "Sem grupo";
    groups.set(g, [...(groups.get(g) ?? []), e]);
  }
  return (
    <>
      <PageHeader
        title="Exercícios"
        subtitle={`${exercises.length} cadastrado(s)`}
        actions={
          <Dialog title="Novo exercício" trigger={<Button>Novo exercício</Button>}>
            <ExerciseForm restDefault={profile.rest_default_sec} />
          </Dialog>
        }
      />
      {exercises.length === 0 ? (
        <Empty title="Sua biblioteca está vazia">Cadastre os exercícios que você faz, com séries, repetições e descanso padrão.</Empty>
      ) : (
        [...groups.entries()]
          .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
          .map(([g, list]) => (
            <Section key={g} title={g}>
              <List>
                {list.map((e) => (
                  <ListItem key={e.id}>
                    <Link href={`/treinos/exercicios/${e.id}`} className="min-w-0 flex-1">
                      <div className="truncate">{e.name}</div>
                      <Muted className="text-xs">
                        {e.default_sets} × {e.default_reps} · descanso {e.default_rest_sec}s{e.equipment ? ` · ${e.equipment}` : ""}
                      </Muted>
                    </Link>
                  </ListItem>
                ))}
              </List>
            </Section>
          ))
      )}
    </>
  );
}
