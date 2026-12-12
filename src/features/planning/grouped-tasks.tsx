"use client";

import { Plus } from "lucide-react";
import { useOptimistic, useRef, useTransition } from "react";
import { toast } from "sonner";
import { List } from "@/components/ui/primitives";
import type { Context, Goal, Project, Task } from "@/lib/types";
import { saveProject, saveTask } from "./actions";
import { TaskRow } from "./task-row";

type Opts = {
  projects: Pick<Project, "id" | "title">[];
  goals: Pick<Goal, "id" | "title">[];
  contexts: Pick<Context, "id" | "name">[];
};

type Group = { id: string | null; title: string; tasks: Task[] };

/** Visualização em lista simples, agrupada por projeto (cliente, faculdade...). */
export function GroupedTasks({ groups, today, ...opts }: { groups: Group[]; today: string } & Opts) {
  return (
    <div className="flex flex-col gap-7">
      {groups.map((g) => (
        <TaskGroup key={g.id ?? "none"} group={g} today={today} {...opts} />
      ))}
      <NewGroup />
    </div>
  );
}

function TaskGroup({ group, today, ...opts }: { group: Group; today: string } & Opts) {
  const [optimistic, addOptimistic] = useOptimistic(group.tasks, (state: Task[], title: string) => [
    ...state,
    { id: `tmp-${Math.random()}`, title, status: "todo", project_id: group.id, priority: 2 } as Task,
  ]);
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = input.current?.value.trim();
    if (!title) return;
    input.current!.value = "";
    const fd = new FormData();
    fd.set("title", title);
    if (group.id) fd.set("project_id", group.id);
    start(async () => {
      addOptimistic(title);
      const r = await saveTask(null, fd);
      if (!r.ok) toast.error(r.error);
    });
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-base font-semibold">{group.title}</h2>
      <List>
        {optimistic.map((t) =>
          t.id.startsWith("tmp-") ? (
            <li key={t.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5 opacity-60">
              <span className="h-6 w-6 shrink-0 rounded-full border-2 border-line-strong" />
              <span className="truncate text-[15px]">{t.title}</span>
            </li>
          ) : (
            <TaskRow key={t.id} task={t} today={today} {...opts} />
          ),
        )}
        <li>
          <form onSubmit={add} className="flex min-h-12 items-center gap-3 px-4">
            <Plus size={18} className="shrink-0 text-faint" />
            <input
              ref={input}
              name="title"
              placeholder="Adicionar tarefa"
              aria-label={`Adicionar tarefa em ${group.title}`}
              autoComplete="off"
              className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
            />
          </form>
        </li>
      </List>
    </section>
  );
}

function NewGroup() {
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const title = input.current?.value.trim();
        if (!title) return;
        const fd = new FormData();
        fd.set("title", title);
        start(async () => {
          const r = await saveProject(null, fd);
          if (!r.ok) toast.error(r.error);
          else input.current!.value = "";
        });
      }}
      className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4"
    >
      <Plus size={18} className="shrink-0 text-faint" />
      <input
        ref={input}
        placeholder={pending ? "Criando…" : "Novo grupo (ex.: Ibmec, nome do cliente)"}
        disabled={pending}
        aria-label="Novo grupo"
        autoComplete="off"
        className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
      />
    </form>
  );
}
