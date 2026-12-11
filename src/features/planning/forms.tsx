"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { WEEKDAYS_SHORT } from "@/domain/dates";
import type { Context, Goal, LifeArea, Project, Task } from "@/lib/types";
import { captureInbox, saveEvent, saveGoal, saveProject, saveTask } from "./actions";
import { EVENT_KINDS } from "./labels";

type Opt = { id: string; title?: string; name?: string };

function repeatValue(task?: Task): string {
  const r = task?.recurrence;
  if (!r) return "";
  if (r.type === "weekly" && r.days.length === 5 && [1, 2, 3, 4, 5].every((d) => r.days.includes(d))) return "weekdays";
  return r.type;
}

export function TaskForm({
  task,
  today,
  defaultDue,
  projects = [],
  goals = [],
  contexts = [],
  compact,
  defaultProject,
  defaultGoal,
}: {
  task?: Task;
  today: string;
  defaultDue?: string | null;
  projects?: Pick<Project, "id" | "title">[];
  goals?: Pick<Goal, "id" | "title">[];
  contexts?: Pick<Context, "id" | "name">[];
  compact?: boolean;
  defaultProject?: string;
  defaultGoal?: string;
}) {
  const [repeat, setRepeat] = useState(repeatValue(task));
  return (
    <ActionForm action={saveTask} reset={!task}>
      {task ? <input type="hidden" name="id" value={task.id} /> : null}
      <Field label="Tarefa">
        <Input name="title" defaultValue={task?.title} required maxLength={300} autoFocus={!task} placeholder="O que precisa ser feito?" />
      </Field>
      <Row>
        <Field label="Data">
          <Input name="due_date" type="date" defaultValue={task ? (task.due_date ?? "") : (defaultDue === undefined ? today : (defaultDue ?? ""))} />
        </Field>
        <Field label="Prioridade">
          <Select name="priority" defaultValue={String(task?.priority ?? 2)}>
            <option value="1">Alta</option>
            <option value="2">Normal</option>
            <option value="3">Baixa</option>
          </Select>
        </Field>
      </Row>
      {!compact ? (
        <>
          <Row>
            <Field label="Horário">
              <Input name="due_time" type="time" defaultValue={task?.due_time?.slice(0, 5) ?? ""} />
            </Field>
            <Field label="Estimativa (min)">
              <Input name="estimate_min" inputMode="numeric" defaultValue={task?.estimate_min ?? ""} />
            </Field>
          </Row>
          <Field label="Repetir">
            <Select name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
              <option value="">Não repete</option>
              <option value="daily">Todo dia</option>
              <option value="weekdays">Dias úteis</option>
              <option value="weekly">Semanal</option>
              <option value="monthly">Mensal</option>
              <option value="yearly">Anual</option>
            </Select>
          </Field>
          {repeat === "weekly" ? (
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS_SHORT.map((d, i) => (
                <label key={d} className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="weekdays[]"
                    value={i}
                    defaultChecked={task?.recurrence?.type === "weekly" && task.recurrence.days.includes(i)}
                  />
                  {d}
                </label>
              ))}
            </div>
          ) : null}
          {projects.length || goals.length ? (
            <Row>
              <Field label="Projeto">
                <Select name="project_id" defaultValue={task?.project_id ?? defaultProject ?? ""}>
                  <option value="">—</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Objetivo">
                <Select name="goal_id" defaultValue={task?.goal_id ?? defaultGoal ?? ""}>
                  <option value="">—</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </Select>
              </Field>
            </Row>
          ) : null}
          {contexts.length ? (
            <Field label="Contexto">
              <Select name="context_id" defaultValue={task?.context_id ?? ""}>
                <option value="">—</option>
                {contexts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label="Notas">
            <Textarea name="notes" defaultValue={task?.notes ?? ""} />
          </Field>
        </>
      ) : (
        <>
          {defaultProject ? <input type="hidden" name="project_id" value={defaultProject} /> : null}
          {defaultGoal ? <input type="hidden" name="goal_id" value={defaultGoal} /> : null}
        </>
      )}
      {!task ? <Checkbox name="focus" label="É uma das 3 prioridades de hoje" /> : null}
      <SubmitButton>{task ? "Salvar" : "Criar tarefa"}</SubmitButton>
    </ActionForm>
  );
}

export function InboxForm() {
  return (
    <ActionForm action={captureInbox}>
      <Field label="Ideia, lembrete, compra, experiência…">
        <Textarea name="content" required maxLength={2000} autoFocus placeholder="Escreva sem se preocupar em organizar agora" />
      </Field>
      <SubmitButton>Guardar</SubmitButton>
    </ActionForm>
  );
}

export function GoalForm({ goal, areas, today }: { goal?: Goal; areas: Pick<LifeArea, "id" | "name">[]; today: string }) {
  return (
    <ActionForm action={saveGoal} reset={!goal}>
      {goal ? <input type="hidden" name="id" value={goal.id} /> : null}
      <Field label="Objetivo">
        <Input name="title" defaultValue={goal?.title} required maxLength={200} placeholder="Ex.: Ganhar 5 kg de massa magra" />
      </Field>
      <Row>
        <Field label="Área da vida">
          <Select name="area_id" defaultValue={goal?.area_id ?? ""}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prioridade">
          <Select name="priority" defaultValue={String(goal?.priority ?? 2)}>
            <option value="1">Alta</option>
            <option value="2">Normal</option>
            <option value="3">Baixa</option>
          </Select>
        </Field>
      </Row>
      <Field label="Por que isso importa?">
        <Textarea name="why" defaultValue={goal?.why ?? ""} placeholder="O motivo ajuda a retomar quando a motivação cair" />
      </Field>
      <Row>
        <Field label="Início">
          <Input name="start_date" type="date" defaultValue={goal?.start_date ?? today} />
        </Field>
        <Field label="Prazo">
          <Input name="due_date" type="date" defaultValue={goal?.due_date ?? ""} />
        </Field>
      </Row>
      <Field label="Indicador de sucesso" hint="Opcional. Ex.: peso (kg), reserva (R$), livros lidos">
        <Input name="metric" defaultValue={goal?.metric ?? ""} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Valor inicial">
          <Input name="start_value" inputMode="decimal" defaultValue={goal?.start_value ?? ""} />
        </Field>
        <Field label="Valor desejado">
          <Input name="target_value" inputMode="decimal" defaultValue={goal?.target_value ?? ""} />
        </Field>
        <Field label="Unidade">
          <Input name="unit" defaultValue={goal?.unit ?? ""} placeholder="kg" />
        </Field>
      </div>
      <Field label="Descrição">
        <Textarea name="description" defaultValue={goal?.description ?? ""} />
      </Field>
      <SubmitButton>{goal ? "Salvar" : "Criar objetivo"}</SubmitButton>
    </ActionForm>
  );
}

export function ProjectForm({
  project,
  goals,
  areas,
  contexts,
  defaultGoal,
}: {
  project?: Project;
  goals: Opt[];
  areas: Opt[];
  contexts: Opt[];
  defaultGoal?: string;
}) {
  return (
    <ActionForm action={saveProject} reset={!project}>
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      <Field label="Projeto">
        <Input name="title" defaultValue={project?.title} required maxLength={200} />
      </Field>
      <Row>
        <Field label="Objetivo">
          <Select name="goal_id" defaultValue={project?.goal_id ?? defaultGoal ?? ""}>
            <option value="">—</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prazo">
          <Input name="due_date" type="date" defaultValue={project?.due_date ?? ""} />
        </Field>
      </Row>
      <Row>
        <Field label="Área">
          <Select name="area_id" defaultValue={project?.area_id ?? ""}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Contexto">
          <Select name="context_id" defaultValue={project?.context_id ?? ""}>
            <option value="">—</option>
            {contexts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
      </Row>
      <Field label="Descrição">
        <Textarea name="description" defaultValue={project?.description ?? ""} />
      </Field>
      <SubmitButton>{project ? "Salvar" : "Criar projeto"}</SubmitButton>
    </ActionForm>
  );
}

export function EventForm({
  event,
  date,
}: {
  event?: { id: string; title: string; kind: string; start_date: string; end_date: string | null; start_time: string | null; end_time: string | null; location: string | null; notes: string | null };
  date: string;
}) {
  return (
    <ActionForm action={saveEvent} reset={!event}>
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <Field label="Título">
        <Input name="title" defaultValue={event?.title} required autoFocus={!event} />
      </Field>
      <Field label="Tipo">
        <Select name="kind" defaultValue={event?.kind ?? "event"}>
          {Object.entries(EVENT_KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Row>
        <Field label="Início">
          <Input name="start_date" type="date" defaultValue={event?.start_date ?? date} required />
        </Field>
        <Field label="Fim" hint="Para eventos de vários dias">
          <Input name="end_date" type="date" defaultValue={event?.end_date ?? ""} />
        </Field>
      </Row>
      <Row>
        <Field label="Hora início" hint="Vazio = dia inteiro">
          <Input name="start_time" type="time" defaultValue={event?.start_time?.slice(0, 5) ?? ""} />
        </Field>
        <Field label="Hora fim">
          <Input name="end_time" type="time" defaultValue={event?.end_time?.slice(0, 5) ?? ""} />
        </Field>
      </Row>
      <Field label="Local">
        <Input name="location" defaultValue={event?.location ?? ""} />
      </Field>
      <Field label="Notas">
        <Textarea name="notes" defaultValue={event?.notes ?? ""} />
      </Field>
      <SubmitButton>{event ? "Salvar" : "Criar evento"}</SubmitButton>
    </ActionForm>
  );
}
