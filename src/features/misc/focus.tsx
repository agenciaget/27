"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Button, Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { formatClock } from "@/domain/training";
import type { FocusSession } from "@/lib/types";
import { finishFocus, startFocus } from "./actions";

export function StartFocusForm({
  tasks,
  contexts,
  defaultTask,
}: {
  tasks: { id: string; title: string }[];
  contexts: { id: string; name: string }[];
  defaultTask?: string;
}) {
  const [min, setMin] = useState("50");
  return (
    <ActionForm action={startFocus}>
      <Field label="Tarefa">
        <Select name="task_id" defaultValue={defaultTask ?? ""}>
          <option value="">— Sem tarefa (descrever abaixo) —</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Ou descreva o foco">
        <Input name="label" placeholder="Ex.: estudar para a prova" />
      </Field>
      <Row>
        <Field label="Contexto">
          <Select name="context_id" defaultValue="">
            <option value="">—</option>
            {contexts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Duração (min)">
          <Input name="planned_min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} required />
        </Field>
      </Row>
      <div className="flex gap-2">
        {[25, 50, 90].map((m) => (
          <Button key={m} type="button" size="sm" variant={min === String(m) ? "secondary" : "outline"} onClick={() => setMin(String(m))}>
            {m} min
          </Button>
        ))}
      </div>
      <SubmitButton>Começar foco</SubmitButton>
    </ActionForm>
  );
}

export function FocusTimer({ session, title }: { session: FocusSession; title: string }) {
  const router = useRouter();
  const endsAt = new Date(session.started_at).getTime() + session.planned_min * 60_000;
  const [now, setNow] = useState(() => Date.now());
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const fired = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const remaining = Math.max(0, Math.round((endsAt - now) / 1000));
  const elapsed = Math.max(0, Math.round((now - new Date(session.started_at).getTime()) / 1000));
  useEffect(() => {
    if (remaining === 0 && !fired.current) {
      fired.current = true;
      navigator.vibrate?.([300, 100, 300]);
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
        void navigator.serviceWorker?.getRegistration().then((reg) => reg?.active?.postMessage({ type: "notify", title: "Foco concluído", body: title }));
      }
      toast.success("Tempo de foco concluído!");
    }
  }, [remaining, title]);

  const finish = (status: "completed" | "interrupted") =>
    start(async () => {
      const r = await finishFocus(session.id, status, note || null);
      if (r.ok) {
        toast.success(r.message ?? "Foco encerrado");
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 text-center">
      <div className="text-sm text-muted">{title}</div>
      <div className="tabular my-4 text-6xl font-semibold tracking-tight">{remaining > 0 ? formatClock(remaining) : "0:00"}</div>
      <div className="text-xs text-faint">
        {remaining > 0 ? `${Math.floor(elapsed / 60)} de ${session.planned_min} min` : `Tempo planejado concluído · ${Math.floor(elapsed / 60)} min no total`}
      </div>
      <div className="mx-auto mt-6 max-w-sm text-left">
        <Field label="Nota (opcional)">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="O que avançou? O que atrapalhou?" />
        </Field>
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <Button disabled={pending} onClick={() => finish("completed")}>
          Concluir
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => finish("interrupted")}>
          Interromper
        </Button>
      </div>
    </div>
  );
}
