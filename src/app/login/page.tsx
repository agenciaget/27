import type { Metadata } from "next";
import { supabaseEnv } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const { next, erro } = await searchParams;
  const { configured } = supabaseEnv();
  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <div className="mb-10">
        <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-lg font-semibold text-accent-fg">L</div>
        <h1 className="text-3xl font-semibold tracking-tight">Life OS</h1>
        <p className="mt-2 text-muted">Planejar, executar e acompanhar — em um só lugar.</p>
      </div>
      {!configured ? (
        <div className="rounded-2xl border border-warn/30 bg-warn-soft p-4 text-sm text-warn">
          <p className="font-medium">Supabase ainda não configurado</p>
          <p className="mt-1">
            Defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> nas variáveis de
            ambiente (veja <code>docs/SETUP.md</code>).
          </p>
        </div>
      ) : (
        <>
          {erro ? (
            <p className="mb-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
              O link de confirmação é inválido ou expirou. Tente entrar novamente.
            </p>
          ) : null}
          <LoginForm next={next} />
        </>
      )}
    </main>
  );
}
