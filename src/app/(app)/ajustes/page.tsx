import type { Metadata } from "next";
import { Button, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { SettingsForm, SimpleListEditor, ThemeToggle } from "@/features/misc/settings";
import { signOut } from "@/app/login/actions";
import { getContext, rows } from "@/lib/session";
import type { Context, LifeArea, MealType } from "@/lib/types";

export const metadata: Metadata = { title: "Ajustes" };

export default async function AjustesPage() {
  const { supabase, profile, user } = await getContext();
  const [meals, areas, contexts] = await Promise.all([
    supabase.from("meal_types").select("*").order("position").then((r) => rows<MealType>(r)),
    supabase.from("life_areas").select("*").order("position").then((r) => rows<LifeArea>(r)),
    supabase.from("contexts").select("*").order("position").then((r) => rows<Context>(r)),
  ]);
  return (
    <>
      <PageHeader title="Ajustes" subtitle={user.email ?? undefined} />
      <Section title="Aparência">
        <ThemeToggle />
      </Section>
      <Section title="Preferências">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <SettingsForm profile={profile} />
        </div>
      </Section>
      <Section title="Refeições do dia">
        <SimpleListEditor table="meal_types" items={meals.map((m) => ({ id: m.id, name: m.name, enabled: m.active }))} />
      </Section>
      <Section title="Áreas da vida">
        <SimpleListEditor table="life_areas" items={areas.map((a) => ({ id: a.id, name: a.name, enabled: !a.archived_at }))} />
      </Section>
      <Section title="Contextos">
        <SimpleListEditor table="contexts" items={contexts.map((c) => ({ id: c.id, name: c.name, enabled: !c.archived_at }))} />
      </Section>
      <Section title="Seus dados">
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <p className="text-sm">Baixe uma cópia completa dos seus registros em JSON (backup pessoal ou migração).</p>
          <a href="/api/export" className="text-sm font-medium text-accent" download>
            Exportar meus dados (JSON)
          </a>
          <Muted className="text-xs">Itens arquivados nunca são apagados: ficam fora das listas, mas permanecem no histórico e na exportação.</Muted>
        </div>
      </Section>
      <form action={signOut}>
        <Button type="submit" variant="outline">
          Sair
        </Button>
      </form>
    </>
  );
}
