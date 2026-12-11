"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/primitives";
import { signIn, signUp } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  return (
    <div>
      <ActionForm key={mode} action={mode === "in" ? signIn : signUp} reset={false}>
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="E-mail">
          <Input name="email" type="email" autoComplete="email" required inputMode="email" />
        </Field>
        <Field label="Senha" hint={mode === "up" ? "Mínimo de 8 caracteres." : undefined}>
          <Input name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={8} />
        </Field>
        <SubmitButton className="mt-2 w-full">{mode === "in" ? "Entrar" : "Criar conta"}</SubmitButton>
      </ActionForm>
      <button
        type="button"
        onClick={() => setMode(mode === "in" ? "up" : "in")}
        className="mt-6 w-full text-center text-sm text-muted hover:text-fg"
      >
        {mode === "in" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}
      </button>
    </div>
  );
}
