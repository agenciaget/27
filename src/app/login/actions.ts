"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

const credentials = z.object({
  email: z.string().trim().email("E-mail inválido"),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres"),
  next: z.string().optional(),
});

function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/hoje";
}

export async function signIn(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    return {
      ok: false,
      error: error.message.includes("confirm")
        ? "Confirme seu e-mail antes de entrar (verifique a caixa de entrada)."
        : "E-mail ou senha incorretos.",
    };
  }
  redirect(safeNext(parsed.data.next));
}

export async function signUp(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) {
    return {
      ok: false,
      error: error.message.toLowerCase().includes("signups not allowed")
        ? "Novos cadastros estão desativados neste Life OS."
        : "Não foi possível criar a conta: " + error.message,
    };
  }
  if (data.session) redirect("/hoje");
  return { ok: true, message: "Conta criada. Confirme pelo link enviado ao seu e-mail." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
