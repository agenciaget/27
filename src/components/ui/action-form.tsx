"use client";

import { useActionState, useEffect, useRef, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";
import { useDialog } from "./dialog";
import { Button, cn } from "./primitives";

type FormAction = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/**
 * Formulário ligado a uma Server Action. Mostra toast, limpa o formulário e fecha o diálogo
 * em caso de sucesso. Erros aparecem inline.
 */
export function ActionForm({
  action,
  children,
  className,
  success,
  reset = true,
  closeOnSuccess = true,
  onSuccess,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  success?: string;
  reset?: boolean;
  closeOnSuccess?: boolean;
  onSuccess?: (r: ActionResult & { ok: true }) => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const dialog = useDialog();
  const lastHandled = useRef<ActionResult | null>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      const msg = state.message ?? success;
      if (msg) toast.success(msg);
      if (reset) formRef.current?.reset();
      if (closeOnSuccess) dialog?.close();
      onSuccess?.(state);
    }
  }, [state, success, reset, closeOnSuccess, dialog, onSuccess]);

  return (
    <form ref={formRef} action={formAction} className={cn("flex flex-col gap-4", className)}>
      {children}
      {state && !state.ok ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function SubmitButton({
  children = "Salvar",
  className,
  variant = "primary",
  size = "lg",
}: {
  children?: ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant} size={size} className={className}>
      {pending ? "Salvando…" : children}
    </Button>
  );
}

/** Botão que executa uma Server Action sem formulário (com confirmação opcional). */
export function ActionButton({
  action,
  children,
  confirm,
  success,
  variant = "ghost",
  size = "sm",
  className,
  title,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  confirm?: string;
  success?: string;
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  size?: "sm" | "md" | "lg" | "icon";
  className?: string;
  title?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      title={title}
      aria-label={title}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await action();
          if (r.ok) {
            if (r.message ?? success) toast.success(r.message ?? success);
          } else toast.error(r.error);
        });
      }}
    >
      {children}
    </Button>
  );
}
