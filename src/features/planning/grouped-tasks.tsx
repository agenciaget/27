"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/components/ui/primitives";
import type { Context, Goal, Project, Task } from "@/lib/types";
import { reorderTasks, saveProject, saveTask } from "./actions";
import { TaskRow } from "./task-row";

type Opts = {
  projects: Pick<Project, "id" | "title">[];
  goals: Pick<Goal, "id" | "title">[];
  contexts: Pick<Context, "id" | "name">[];
};

type Group = { id: string | null; title: string; tasks: Task[] };

const NONE = "__none__";
const key = (id: string | null) => id ?? NONE;

/**
 * Lista simples agrupada por projeto (cliente, faculdade...), com arrastar e soltar:
 * reordena dentro do grupo e move tarefas entre grupos. A ordem é salva no banco.
 */
export function GroupedTasks({ groups, today, ...opts }: { groups: Group[]; today: string } & Opts) {
  // Estado local = fonte da verdade durante o arraste; ressincroniza quando o servidor manda dados novos.
  const [items, setItems] = useState<Record<string, Task[]>>(() => toMap(groups));
  const [synced, setSynced] = useState(groups);
  if (synced !== groups) {
    setSynced(groups);
    setItems(toMap(groups));
  }
  const [active, setActive] = useState<Task | null>(null);
  const from = useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const containerOf = (id: string) =>
    id in items ? id : Object.keys(items).find((k) => items[k].some((t) => t.id === id)) ?? null;

  function onStart(e: DragStartEvent) {
    const c = containerOf(String(e.active.id));
    from.current = c;
    setActive(c ? items[c].find((t) => t.id === e.active.id) ?? null : null);
  }

  // Mover entre grupos enquanto arrasta.
  function onOver(e: DragOverEvent) {
    const { active: a, over } = e;
    if (!over) return;
    const src = containerOf(String(a.id));
    const dst = containerOf(String(over.id));
    if (!src || !dst || src === dst) return;
    setItems((prev) => {
      const moving = prev[src].find((t) => t.id === a.id);
      if (!moving) return prev;
      const overIdx = prev[dst].findIndex((t) => t.id === over.id);
      const idx = overIdx >= 0 ? overIdx : prev[dst].length;
      const next = [...prev[dst]];
      next.splice(idx, 0, moving);
      return { ...prev, [src]: prev[src].filter((t) => t.id !== a.id), [dst]: next };
    });
  }

  function onEnd(e: DragEndEvent) {
    setActive(null);
    const { active: a, over } = e;
    const origin = from.current;
    from.current = null;
    if (!over) return;
    const dst = containerOf(String(a.id));
    if (!dst) return;
    let list = items[dst];
    const oldIdx = list.findIndex((t) => t.id === a.id);
    const newIdx = list.findIndex((t) => t.id === over.id);
    if (newIdx >= 0 && oldIdx !== newIdx) {
      list = arrayMove(list, oldIdx, newIdx);
      setItems((prev) => ({ ...prev, [dst]: list }));
    } else if (origin === dst && oldIdx === newIdx) {
      return; // soltou no mesmo lugar
    }
    const projectId = dst === NONE ? null : dst;
    reorderTasks(
      projectId,
      list.map((t) => t.id),
    ).then((r) => {
      if (!r.ok) {
        toast.error(r.error);
        setItems(toMap(groups));
      }
    });
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onStart}
      onDragOver={onOver}
      onDragEnd={onEnd}
      onDragCancel={() => {
        setActive(null);
        setItems(toMap(groups));
      }}
    >
      <div className="flex flex-col gap-7">
        {groups.map((g) => (
          <TaskGroup key={key(g.id)} group={g} tasks={items[key(g.id)] ?? []} today={today} {...opts} />
        ))}
        <NewGroup />
      </div>
      <DragOverlay>
        {active ? (
          <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 shadow-lg">
            <GripVertical size={18} className="text-faint" />
            <span className="truncate text-[15px]">{active.title}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function toMap(groups: Group[]) {
  return Object.fromEntries(groups.map((g) => [key(g.id), g.tasks]));
}

function TaskGroup({ group, tasks, today, ...opts }: { group: Group; tasks: Task[]; today: string } & Opts) {
  const [adding, setAdding] = useState<string[]>([]);
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const { setNodeRef, isOver } = useDroppable({ id: key(group.id) });

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = input.current?.value.trim();
    if (!title) return;
    input.current!.value = "";
    const fd = new FormData();
    fd.set("title", title);
    if (group.id) fd.set("project_id", group.id);
    setAdding((a) => [...a, title]);
    start(async () => {
      const r = await saveTask(null, fd);
      if (!r.ok) toast.error(r.error);
      setAdding((a) => {
        const i = a.indexOf(title);
        return i < 0 ? a : [...a.slice(0, i), ...a.slice(i + 1)];
      });
    });
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-base font-semibold">{group.title}</h2>
      <ul
        ref={setNodeRef}
        className={cn(
          "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface transition-colors",
          isOver && "border-accent",
        )}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((t) => (
            <SortableTask key={t.id} task={t} today={today} {...opts} />
          ))}
        </SortableContext>
        {adding.map((title, i) => (
          <li key={`${title}-${i}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 opacity-60">
            <span className="h-6 w-6 shrink-0 rounded-full border-2 border-line-strong" />
            <span className="truncate text-[15px]">{title}</span>
          </li>
        ))}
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
      </ul>
    </section>
  );
}

function SortableTask({ task, today, ...opts }: { task: Task; today: string } & Opts) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });
  return (
    <TaskRow
      task={task}
      today={today}
      {...opts}
      rootRef={setNodeRef}
      rootStyle={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.35 : undefined }}
      handle={
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label="Arrastar para reordenar"
          className="flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-faint hover:text-fg active:cursor-grabbing"
        >
          <GripVertical size={18} />
        </button>
      }
    />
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
          else if (input.current) input.current.value = "";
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
