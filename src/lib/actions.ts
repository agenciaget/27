import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth";
import { DEFAULT_TZ, isYmd, todayIn } from "@/domain/dates";
import { parseMoneyToCents } from "@/domain/money";

export type ActionResult =
  | { ok: true; message?: string; id?: string; data?: unknown }
  | { ok: false; error: string };

export interface ActionCtx {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  tz: string;
  today: string;
}

/**
 * Envolve uma Server Action: autentica, trata erros e revalida as telas.
 * Erros viram mensagens amigáveis; detalhes vão para o log do servidor.
 */
export async function runAction(
  fn: (ctx: ActionCtx) => Promise<ActionResult | void>,
  opts: { revalidate?: boolean } = {},
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
    const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
    const tz = (profile?.timezone as string | undefined) || DEFAULT_TZ;
    const result = await fn({ supabase, userId: user.id, tz, today: todayIn(tz) });
    if (opts.revalidate !== false) revalidatePath("/", "layout");
    return result ?? { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Dados inválidos" };
    }
    console.error("Erro na ação:", error);
    return { ok: false, error: "Não foi possível salvar. Tente novamente." };
  }
}

/** Erro com mensagem que pode ser mostrada ao usuário. */
export class UserError extends Error {}

/** Lança se a operação do Supabase falhou. */
export function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    if (res.error.code === "23505") throw new UserError("Já existe um registro igual.");
    if (res.error.code === "23503") throw new UserError("Este item está em uso por outros registros e não pode ser removido. Arquive-o.");
    if (res.error.code === "23514") throw new UserError("Algum valor está fora do permitido.");
    throw new Error(res.error.message);
  }
  return res.data;
}

/** FormData → objeto simples (chaves terminadas em [] viram arrays). */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    if (key.endsWith("[]")) out[key.slice(0, -2)] = fd.getAll(key).map(String);
    else out[key] = String(fd.get(key) ?? "");
  }
  return out;
}

export function parseForm<T extends z.ZodType>(schema: T, fd: FormData): z.infer<T> {
  return schema.parse(formToObject(fd));
}

// ---------------------------------------------------------------------------
// Campos reutilizáveis (todos aceitam string vinda de formulário)
// ---------------------------------------------------------------------------
const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const f = {
  text: (label: string, max = 200) =>
    z.string({ error: `${label} é obrigatório` }).trim().min(1, `${label} é obrigatório`).max(max, `${label} muito longo`),
  optText: (max = 2000) =>
    z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional()).transform((v) => v ?? null),
  date: (label = "Data") => z.string().refine(isYmd, `${label} inválida`),
  optDate: () =>
    z.preprocess(emptyToNull, z.string().refine(isYmd, "Data inválida").nullable().optional()).transform((v) => v ?? null),
  optTime: () =>
    z.preprocess(emptyToNull, z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Hora inválida").nullable().optional()).transform((v) => v ?? null),
  int: (label: string, min = 0, max = 1_000_000) =>
    z.coerce.number({ error: `${label} inválido` }).int(`${label} deve ser inteiro`).min(min, `${label} muito baixo`).max(max, `${label} muito alto`),
  optInt: (min = 0, max = 1_000_000) =>
    z.preprocess(emptyToNull, z.coerce.number().int().min(min).max(max).nullable().optional()).transform((v) => v ?? null),
  optNum: (min = 0, max = 1_000_000) =>
    z
      .preprocess((v) => (typeof v === "string" ? (v.trim() === "" ? null : v.replace(",", ".")) : v), z.coerce.number().min(min).max(max).nullable().optional())
      .transform((v) => v ?? null),
  num: (label: string, min = 0, max = 1_000_000) =>
    z.preprocess(
      (v) => (typeof v === "string" ? v.replace(",", ".") : v),
      z.coerce.number({ error: `${label} inválido` }).min(min, `${label} muito baixo`).max(max, `${label} muito alto`),
    ),
  money: (label = "Valor") =>
    z
      .string()
      .transform((v, ctx) => {
        const c = parseMoneyToCents(v);
        if (c === null || c <= 0) {
          ctx.addIssue({ code: "custom", message: `${label} inválido` });
          return z.NEVER;
        }
        return c;
      }),
  optMoney: () =>
    z.preprocess(emptyToNull, z.string().nullable().optional()).transform((v, ctx) => {
      if (v === null || v === undefined) return null;
      const c = parseMoneyToCents(v);
      if (c === null) {
        ctx.addIssue({ code: "custom", message: "Valor inválido" });
        return z.NEVER;
      }
      return c;
    }),
  optId: () =>
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()).transform((v) => v ?? null),
  id: () => z.string().uuid("Registro inválido"),
  bool: () => z.preprocess((v) => v === "on" || v === "true" || v === "1" || v === true, z.boolean()),
  priority: () => z.coerce.number().int().min(1).max(3).default(2),
};

export { todayIn };
