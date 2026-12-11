import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth";
import { DEFAULT_TZ, todayIn } from "@/domain/dates";
import type { Profile } from "@/lib/types";

/** Contexto do usuário autenticado para Server Components (memoizado por requisição). */
export const getContext = cache(async () => {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const p = (profile ?? { id: user.id, timezone: DEFAULT_TZ }) as Profile;
  const tz = p.timezone || DEFAULT_TZ;
  return { supabase, user, profile: p, tz, today: todayIn(tz) };
});

export type AppContext = Awaited<ReturnType<typeof getContext>>;

/** Lança erro se a consulta falhou; devolve as linhas tipadas. */
export function rows<T>(res: { data: unknown; error: { message: string } | null }): T[] {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T[];
}

export function one<T>(res: { data: unknown; error: { message: string } | null }): T | null {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? null) as T | null;
}
