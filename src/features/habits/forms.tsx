"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { cn, Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { WEEKDAYS_SHORT, formatShort } from "@/domain/dates";
import { isScheduledOn, type HabitStatus } from "@/domain/habits";
import { sendOrQueue } from "@/lib/offline/queue";
import type { Habit, LifeArea } from "@/lib/types";
import { saveHabit, saveHabitLogOffline } from "./actions";

export function HabitForm({ habit, areas }: { habit?: Habit; areas: Pick<LifeArea, "id" | "name">[] }) {
  const [kind, setKind] = useState(habit?.kind ?? "build");
  const [measure, setMeasure] = useState(habit?.measure ?? "check");
  const [type, setType] = useState(habit?.schedule.type ?? "daily");
  const sched = habit?.schedule;
  return (
    <ActionForm action={saveHabit} reset={!habit}>
      {habit ? <input type="hidden" name="id" value={habit.id} /> : null}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 text-sm">
        {(["build", "reduce"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-lg py-1.5", kind === k ? "bg-surface font-medium shadow-sm" : "text-muted")}>
            {k === "build" ? "Construir" : "Reduzir / parar"}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      <Field label="Nome">
        <Input name="name" defaultValue={habit?.name} required maxLength={120} placeholder={kind === "build" ? "Ex.: Ler 20 páginas" : "Ex.: Pedir delivery"} />
      </Field>
      {kind === "build" ? (
        <Row>
          <Field label="Como medir">
            <Select name="measure" value={measure} onChange={(e) => setMeasure(e.target.value as Habit["measure"])}>
              <option value="check">Feito / não feito</option>
              <option value="count">Quantidade</option>
              <option value="duration">Duração (min)</option>
            </Select>
          </Field>
          {measure !== "check" ? (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Meta">
                <Input name="target_value" inputMode="decimal" defaultValue={habit?.target_value ?? ""} />
              </Field>
              <Field label="Unidade">
                <Input name="unit" defaultValue={habit?.unit ?? (measure === "duration" ? "min" : "")} />
              </Field>
            </div>
          ) : (
            <span />
          )}
        </Row>
      ) : (
        <input type="hidden" name="measure" value="check" />
      )}
      <Field label="Frequência">
        <Select name="schedule_type" value={type} onChange={(e) => setType(e.target.value as Habit["schedule"]["type"])}>
          <option value="daily">Todos os dias</option>
          <option value="weekdays">Dias específicos</option>
          <option value="times_per_week">X vezes por semana</option>
          <option value="interval">A cada N dias</option>
        </Select>
      </Field>
      {type === "weekdays" ? (
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS_SHORT.map((d, i) => (
            <label key={d} className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm">
              <input type="checkbox" name="days[]" value={i} defaultChecked={sched?.type === "weekdays" ? sched.days.includes(i) : i >= 1 && i <= 5} />
              {d}
            </label>
          ))}
        </div>
      ) : null}
      {type === "times_per_week" ? (
        <Field label="Vezes por semana">
          <Input name="times" inputMode="numeric" defaultValue={sched?.type === "times_per_week" ? sched.times : 3} />
        </Field>
      ) : null}
      {type === "interval" ? (
        <Field label="A cada quantos dias">
          <Input name="every" inputMode="numeric" defaultValue={sched?.type === "interval" ? sched.every : 2} />
        </Field>
      ) : null}
      <Row>
        <Field label="Horário (opcional)">
          <Input name="preferred_time" type="time" defaultValue={habit?.preferred_time?.slice(0, 5) ?? ""} />
        </Field>
        <Field label="Área">
          <Select name="area_id" defaultValue={habit?.area_id ?? ""}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </Row>
      <Field label="Início">
        <Input name="start_date" type="date" defaultValue={habit?.start_date ?? ""} />
      </Field>
      <Field label="Descrição">
        <Textarea name="description" defaultValue={habit?.description ?? ""} />
      </Field>
      <SubmitButton>{habit ? "Salvar" : "Criar hábito"}</SubmitButton>
    </ActionForm>
  );
}

const CYCLE: Record<"build" | "reduce", (HabitStatus | null)[]> = {
  build: [null, "done", "partial", "missed"],
  reduce: [null, "avoided", "occurred"],
};

/** Últimos dias de um hábito; toque alterna o estado do dia (útil para registrar dias esquecidos). */
export function WeekStrip({
  habit,
  days,
  logs,
}: {
  habit: Pick<Habit, "id" | "kind" | "schedule" | "start_date">;
  days: string[];
  logs: Record<string, HabitStatus>;
}) {
  const router = useRouter();
  const [state, setState] = useState(logs);
  async function cycle(d: string) {
    const list = CYCLE[habit.kind];
    const cur = state[d] ?? null;
    const next = list[(list.indexOf(cur) + 1) % list.length];
    setState((s) => {
      const copy = { ...s };
      if (next) copy[d] = next;
      else delete copy[d];
      return copy;
    });
    const r = await sendOrQueue("habit", { habit_id: habit.id, log_date: d, status: next, client_id: crypto.randomUUID() }, (p) => saveHabitLogOffline(p));
    if (!r.ok) toast.error(r.error ?? "Erro ao salvar");
    else if (!r.queued) router.refresh();
  }
  return (
    <div className="flex gap-1">
      {days.map((d) => {
        const s = state[d];
        const scheduled = isScheduledOn(habit, d);
        return (
          <button
            key={d}
            type="button"
            onClick={() => cycle(d)}
            title={`${formatShort(d)}${scheduled ? "" : " (não programado)"}`}
            aria-label={`${formatShort(d)}: ${s ?? "sem registro"}`}
            className={cn(
              "h-7 w-7 rounded-lg border text-[10px] transition-colors",
              s === "done" || s === "avoided"
                ? "border-accent bg-accent text-accent-fg"
                : s === "partial"
                  ? "border-accent/50 bg-accent-soft text-accent"
                  : s === "occurred"
                    ? "border-warn bg-warn-soft text-warn"
                    : s === "missed"
                      ? "border-line-strong bg-surface-2 text-faint"
                      : scheduled
                        ? "border-line"
                        : "border-dashed border-line opacity-50",
            )}
          >
            {s === "partial" ? "½" : s === "occurred" ? "!" : s === "missed" ? "–" : ""}
          </button>
        );
      })}
    </div>
  );
}
