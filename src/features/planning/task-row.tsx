"use client";

import { CalendarClock, Check, MoreHorizontal, Pencil, Repeat, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Badge, cn } from "@/components/ui/primitives";
import { relativeLabel } from "@/domain/dates";
import type { ActionResult } from "@/lib/actions";
import type { Context, Goal, Project, Task } from "@/lib/types";
import { cancelTask, rescheduleTask, setTaskDone, setTaskFocus } from "./actions";
import { TaskForm } from "./forms";

export function TaskRow({
  task,
  today,
  projectName,
  showFocus = true,
  projects,
  goals,
  contexts,
  handle,
  rootRef,
  rootStyle,
}: {
  handle?: React.ReactNode;
  rootRef?: (el: HTMLLIElement | null) => void;
  rootStyle?: React.CSSProperties;
  task: Task;
  today: string;
  projectName?: string | null;
  showFocus?: boolean;
  projects?: Pick<Project, "id" | "title">[];
  goals?: Pick<Goal, "id" | "title">[];
  contexts?: Pick<Context, "id" | "name">[];
}) {
  const router = useRouter();
  const [done, setDone] = useState(task.status === "done");
  const [menu, setMenu] = useState(false);
  const [edit, setEdit] = useState(false);
  const [pending, start] = useTransition();
  const overdue = !done && task.due_date && task.due_date < today;
  const focused = task.focus_on === today;

  function run(p: Promise<ActionResult>, ok?: string) {
    start(async () => {
      const r = await p;
      if (!r.ok) toast.error(r.error);
      else if (r.message || ok) toast.success(r.message ?? ok);
      router.refresh();
    });
  }

  return (
    <li
      ref={rootRef}
      style={rootStyle}
      className={cn("group/row flex min-h-14 items-center gap-3 bg-surface py-2.5 pr-4", handle ? "pl-1" : "pl-4", pending && "opacity-60")}
    >
      {handle}
      <button
        type="button"
        onClick={() => {
          setDone(!done);
          run(setTaskDone(task.id, !done));
        }}
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          done ? "border-accent bg-accent text-accent-fg" : task.priority === 1 ? "border-warn" : "border-line-strong hover:border-accent",
        )}
        aria-label={done ? "Reabrir tarefa" : "Concluir tarefa"}
      >
        {done ? <Check size={14} strokeWidth={3} /> : null}
      </button>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEdit(true)}>
        <div className={cn("truncate text-[15px]", done && "text-muted line-through decoration-1")}>{task.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {task.due_date ? (
            <span className={cn(overdue && "text-warn")}>
              {relativeLabel(task.due_date, today)}
              {task.due_time ? ` · ${task.due_time.slice(0, 5)}` : ""}
            </span>
          ) : null}
          {projectName ? <span className="truncate">{projectName}</span> : null}
          {task.recurrence ? <Repeat size={12} aria-label="Recorrente" /> : null}
          {task.priority === 1 ? <Badge tone="warn">alta</Badge> : null}
        </div>
      </button>
      {showFocus && !done ? (
        <button
          type="button"
          onClick={() => run(setTaskFocus(task.id, !focused))}
          className={cn("rounded-lg p-2", focused ? "text-warn" : "text-faint hover:text-muted")}
          aria-label={focused ? "Remover das prioridades de hoje" : "Marcar como prioridade de hoje"}
          title="Prioridade de hoje"
        >
          <Star size={18} fill={focused ? "currentColor" : "none"} />
        </button>
      ) : null}
      <button type="button" onClick={() => setMenu(true)} className="rounded-lg p-2 text-faint hover:text-muted" aria-label="Mais opções">
        <MoreHorizontal size={18} />
      </button>

      <Dialog title={task.title} open={menu} onOpenChange={setMenu}>
        <div className="flex flex-col gap-1">
          {(
            [
              ["today", "Fazer hoje"],
              ["tomorrow", "Amanhã"],
              ["next_week", "Próxima semana"],
              ["none", "Sem data"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className="flex h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2"
              onClick={() => {
                setMenu(false);
                run(rescheduleTask(task.id, k), "Reagendada");
              }}
            >
              <CalendarClock size={18} className="text-muted" /> {label}
            </button>
          ))}
          <button
            type="button"
            className="flex h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2"
            onClick={() => {
              setMenu(false);
              setEdit(true);
            }}
          >
            <Pencil size={18} className="text-muted" /> Editar
          </button>
          <button
            type="button"
            className="flex h-12 items-center gap-3 rounded-xl px-3 text-left text-danger hover:bg-danger-soft"
            onClick={() => {
              setMenu(false);
              run(cancelTask(task.id));
            }}
          >
            <X size={18} /> Cancelar tarefa
          </button>
        </div>
      </Dialog>
      <Dialog title="Editar tarefa" open={edit} onOpenChange={setEdit}>
        <TaskForm task={task} today={today} projects={projects} goals={goals} contexts={contexts} />
      </Dialog>
    </li>
  );
}
