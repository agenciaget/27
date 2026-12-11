"use client";

import { Bell, Check, Minus, Plus, SkipForward, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Button, cn, Field, Textarea } from "@/components/ui/primitives";
import { adjustRest, formatClock, restEndsAtFrom, restRemaining, sessionProgress } from "@/domain/training";
import { flushQueue, sendOrQueue } from "@/lib/offline/queue";
import type { Exercise, WorkoutSession, WorkoutSet } from "@/lib/types";
import { abandonSession, addSet, finishSession, removeSet, saveSetOffline, setRest } from "./actions";
import { SessionExerciseForm } from "./forms";

type ExerciseInfo = Pick<Exercise, "id" | "name" | "muscle_group" | "notes">;

function parseNum(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    /* áudio indisponível */
  }
}

async function notifyRestOver() {
  navigator.vibrate?.([300, 120, 300, 120, 300]);
  beep();
  if (document.visibilityState === "visible") return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg?.active) reg.active.postMessage({ type: "notify", title: "Descanso encerrado", body: "Hora da próxima série." });
  else new Notification("Descanso encerrado", { body: "Hora da próxima série." });
}

export function SessionRunner({
  session,
  sets: initialSets,
  exercises,
  allExercises,
  previous,
  trackRir,
}: {
  session: WorkoutSession;
  sets: WorkoutSet[];
  exercises: ExerciseInfo[];
  allExercises: Pick<Exercise, "id" | "name">[];
  previous: Record<string, string>;
  trackRir: boolean;
}) {
  const router = useRouter();
  const [sets, setSets] = useState(initialSets);
  const touched = useRef(new Map<string, WorkoutSet>());
  const [restEndsAt, setRestEndsAt] = useState<string | null>(session.rest_ends_at);
  const [restDuration, setRestDuration] = useState<number | null>(session.rest_duration_sec);
  const [remaining, setRemaining] = useState(() => restRemaining(session.rest_ends_at));
  const initialPerm = useSyncExternalStore(
    () => () => {},
    () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission),
    () => "unsupported",
  );
  const [askedPerm, setNotifPerm] = useState<string | null>(null);
  const notifPerm = askedPerm ?? initialPerm;
  const [pending, start] = useTransition();
  const firedFor = useRef<string | null>(null);

  // Sincroniza com o servidor (ex.: série adicionada) sem perder edições locais ainda não confirmadas.
  useEffect(() => {
    setSets(initialSets.map((s) => touched.current.get(s.id) ?? s));
  }, [initialSets]);

  // Cronômetro baseado em horário absoluto (sobrevive a tela bloqueada/recarregamento).
  useEffect(() => {
    const tick = () => {
      const r = restRemaining(restEndsAt);
      setRemaining(r);
      if (restEndsAt && r === 0 && firedFor.current !== restEndsAt) {
        firedFor.current = restEndsAt;
        void notifyRestOver();
      }
    };
    tick();
    const t = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [restEndsAt]);

  // Mantém a tela acesa durante o treino (quando suportado).
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const req = async () => {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen");
      } catch {
        /* sem suporte ou negado */
      }
    };
    void req();
    document.addEventListener("visibilitychange", req);
    return () => {
      document.removeEventListener("visibilitychange", req);
      void lock?.release().catch(() => {});
    };
  }, []);

  const groups = useMemo(() => {
    const m = new Map<number, WorkoutSet[]>();
    for (const s of [...sets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_number - b.set_number)) {
      m.set(s.exercise_position, [...(m.get(s.exercise_position) ?? []), s]);
    }
    return [...m.entries()];
  }, [sets]);
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const prog = sessionProgress(sets);

  const update = useCallback((id: string, patch: Partial<WorkoutSet>) => {
    setSets((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        touched.current.set(id, next);
        return next;
      }),
    );
  }, []);

  async function persist(s: WorkoutSet, rest?: { endsAt: string | null; duration: number | null }) {
    const payload: Record<string, unknown> = {
      id: s.id,
      reps: s.reps,
      load_kg: s.load_kg,
      rir: s.rir,
      status: s.status,
      completed_at: s.completed_at,
    };
    if (rest) {
      payload.session_id = session.id;
      payload.rest_ends_at = rest.endsAt;
      payload.rest_duration_sec = rest.duration;
    }
    const r = await sendOrQueue("set", payload, (p) => saveSetOffline(p));
    if (!r.ok) toast.error(r.error ?? "Falha ao salvar a série");
    else if (r.queued) toast("Sem conexão: série guardada e será enviada depois.");
  }

  function complete(s: WorkoutSet) {
    if (s.reps == null) {
      toast.error("Informe as repetições feitas.");
      return;
    }
    const done: WorkoutSet = { ...s, status: "done", completed_at: new Date().toISOString() };
    update(s.id, done);
    const endsAt = s.rest_sec > 0 ? restEndsAtFrom(s.rest_sec) : null;
    setRestEndsAt(endsAt);
    setRestDuration(s.rest_sec || null);
    firedFor.current = null;
    void persist(done, { endsAt, duration: s.rest_sec || null });
  }

  function undo(s: WorkoutSet) {
    const back: WorkoutSet = { ...s, status: "planned", completed_at: null };
    update(s.id, back);
    void persist(back);
  }

  function skip(s: WorkoutSet) {
    const sk: WorkoutSet = { ...s, status: "skipped", completed_at: null };
    update(s.id, sk);
    void persist(sk);
  }

  function changeRest(delta: number) {
    if (!restEndsAt) return;
    const next = adjustRest(restEndsAt, delta);
    setRestEndsAt(next);
    setRestDuration((d) => (d ? Math.max(0, d + delta) : d));
    void setRest(session.id, next, restDuration).catch(() => {});
  }

  function endRest() {
    setRestEndsAt(null);
    void setRest(session.id, null, null).catch(() => {});
  }

  async function askNotifications() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setNotifPerm(p);
  }

  function finish(notes: string) {
    start(async () => {
      await flushQueue();
      const r = await finishSession(session.id, notes || null);
      if (!r.ok) toast.error(r.error);
      else {
        toast.success(r.message ?? "Treino concluído");
        router.refresh();
      }
    });
  }

  const restActive = restEndsAt !== null && remaining > 0;
  const restOver = restEndsAt !== null && remaining === 0;

  return (
    <div className="pb-32">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>
          {prog.done} de {prog.total} séries feitas{prog.skipped ? ` · ${prog.skipped} pulada(s)` : ""}
        </span>
        {notifPerm === "default" ? (
          <button type="button" onClick={askNotifications} className="inline-flex items-center gap-1 text-accent">
            <Bell size={14} /> Ativar alerta de descanso
          </button>
        ) : null}
      </div>

      {groups.length === 0 ? (
        <p className="mb-6 rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
          Sessão sem exercícios. Adicione o primeiro abaixo.
        </p>
      ) : null}

      <div className="flex flex-col gap-4">
        {groups.map(([pos, list]) => {
          const ex = exMap.get(list[0].exercise_id);
          return (
            <section key={pos} className="rounded-2xl border border-line bg-surface p-4">
              <header className="mb-3">
                <h2 className="font-medium">{ex?.name ?? "Exercício"}</h2>
                <p className="text-xs text-muted">
                  {list[0].target_reps ? `Meta: ${list.length} × ${list[0].target_reps}` : `${list.length} séries`} · descanso {formatClock(list[0].rest_sec)}
                  {previous[list[0].exercise_id] ? ` · último: ${previous[list[0].exercise_id]}` : ""}
                </p>
                {ex?.notes ? <p className="mt-1 text-xs text-faint">{ex.notes}</p> : null}
              </header>
              <div className={cn("grid items-center gap-2 text-xs text-faint", trackRir ? "grid-cols-[2rem_1fr_1fr_3.5rem_auto]" : "grid-cols-[2rem_1fr_1fr_auto]")}>
                <span>#</span>
                <span>Carga (kg)</span>
                <span>Reps</span>
                {trackRir ? <span>RIR</span> : null}
                <span />
              </div>
              <ul className="mt-1 flex flex-col gap-2">
                {list.map((s) => (
                  <SetRow key={s.id} s={s} trackRir={trackRir} onChange={(p) => update(s.id, p)} onComplete={() => complete(s)} onUndo={() => undo(s)} onSkip={() => skip(s)} onRemove={async () => {
                    const r = await removeSet(s.id);
                    if (!r.ok) toast.error(r.error);
                  }} />
                ))}
              </ul>
              <button
                type="button"
                className="mt-3 inline-flex items-center gap-1 text-sm text-accent"
                onClick={() =>
                  start(async () => {
                    const r = await addSet(session.id, list[0].exercise_id, pos);
                    if (!r.ok) toast.error(r.error);
                  })
                }
              >
                <Plus size={14} /> Série
              </button>
            </section>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Dialog title="Adicionar exercício" trigger={<Button variant="outline">Adicionar exercício</Button>}>
          <SessionExerciseForm sessionId={session.id} exercises={allExercises} />
        </Dialog>
        <FinishDialog onFinish={finish} pending={pending} pendingSets={prog.total - prog.done - prog.skipped} />
        <Button
          variant="ghost"
          onClick={() => {
            if (!window.confirm("Encerrar sem concluir? As séries já registradas serão mantidas.")) return;
            start(async () => {
              await flushQueue();
              const r = await abandonSession(session.id);
              if (r.ok) {
                toast.success(r.message ?? "Sessão encerrada");
                router.push("/treinos");
              } else toast.error(r.error);
            });
          }}
        >
          Abandonar
        </Button>
      </div>

      {restEndsAt ? (
        <div
          className={cn(
            "fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl px-3 md:bottom-4",
          )}
          role="timer"
          aria-live="polite"
        >
          <div className={cn("flex items-center gap-3 rounded-2xl border p-3 shadow-lg", restOver ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface")}>
            <div className="min-w-0 flex-1">
              <div className="text-xs opacity-80">{restOver ? "Descanso encerrado" : "Descanso"}</div>
              <div className="tabular text-3xl font-semibold">{restActive ? formatClock(remaining) : "0:00"}</div>
              {restActive && restDuration ? (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.min(100, (remaining / restDuration) * 100)}%` }} />
                </div>
              ) : null}
            </div>
            {restActive ? (
              <>
                <Button size="icon" variant="outline" onClick={() => changeRest(-30)} title="Menos 30 segundos">
                  <Minus size={16} />
                </Button>
                <Button size="icon" variant="outline" onClick={() => changeRest(30)} title="Mais 30 segundos">
                  <Plus size={16} />
                </Button>
              </>
            ) : null}
            <Button size="icon" variant={restOver ? "secondary" : "ghost"} onClick={endRest} title={restOver ? "Fechar" : "Pular descanso"}>
              <SkipForward size={16} />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SetRow({
  s,
  trackRir,
  onChange,
  onComplete,
  onUndo,
  onSkip,
  onRemove,
}: {
  s: WorkoutSet;
  trackRir: boolean;
  onChange: (p: Partial<WorkoutSet>) => void;
  onComplete: () => void;
  onUndo: () => void;
  onSkip: () => void;
  onRemove: () => void;
}) {
  const [load, setLoad] = useState(s.load_kg != null ? String(s.load_kg).replace(".", ",") : "");
  const [reps, setReps] = useState(s.reps != null ? String(s.reps) : "");
  const [rir, setRir] = useState(s.rir != null ? String(s.rir) : "");
  const done = s.status === "done";
  const skipped = s.status === "skipped";
  const input = "h-11 w-full rounded-lg border border-line bg-bg px-2 text-center text-[15px] tabular focus:border-accent focus:outline-none disabled:opacity-60";

  return (
    <li className={cn("grid items-center gap-2", trackRir ? "grid-cols-[2rem_1fr_1fr_3.5rem_auto]" : "grid-cols-[2rem_1fr_1fr_auto]", skipped && "opacity-50")}>
      <span className={cn("text-sm tabular", done ? "text-accent" : "text-muted")}>{s.set_number}</span>
      <input
        className={input}
        inputMode="decimal"
        value={load}
        disabled={done}
        aria-label={`Carga da série ${s.set_number}`}
        onChange={(e) => {
          setLoad(e.target.value);
          onChange({ load_kg: parseNum(e.target.value) });
        }}
      />
      <input
        className={input}
        inputMode="numeric"
        value={reps}
        placeholder={s.target_reps ?? ""}
        disabled={done}
        aria-label={`Repetições da série ${s.set_number}`}
        onChange={(e) => {
          setReps(e.target.value);
          const n = parseNum(e.target.value);
          onChange({ reps: n == null ? null : Math.round(n) });
        }}
      />
      {trackRir ? (
        <input
          className={input}
          inputMode="numeric"
          value={rir}
          disabled={done}
          aria-label={`RIR da série ${s.set_number}`}
          onChange={(e) => {
            setRir(e.target.value);
            const n = parseNum(e.target.value);
            onChange({ rir: n == null ? null : Math.min(10, Math.round(n)) });
          }}
        />
      ) : null}
      <div className="flex items-center gap-1">
        {done ? (
          <Button size="icon" variant="ghost" onClick={onUndo} title="Editar série">
            <Undo2 size={16} />
          </Button>
        ) : skipped ? (
          <Button size="icon" variant="ghost" onClick={onUndo} title="Retomar série">
            <Undo2 size={16} />
          </Button>
        ) : (
          <>
            <Button size="icon" onClick={onComplete} title="Concluir série">
              <Check size={18} />
            </Button>
            <details className="relative">
              <summary className="flex h-9 w-7 cursor-pointer list-none items-center justify-center text-muted" aria-label="Mais opções">⋯</summary>
              <div className="absolute right-0 z-10 mt-1 flex w-36 flex-col rounded-xl border border-line bg-surface p-1 text-sm shadow-lg">
                <button type="button" className="rounded-lg px-3 py-2 text-left hover:bg-surface-2" onClick={onSkip}>
                  Pular série
                </button>
                <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-danger hover:bg-surface-2" onClick={onRemove}>
                  <Trash2 size={14} /> Remover
                </button>
              </div>
            </details>
          </>
        )}
      </div>
    </li>
  );
}

function FinishDialog({ onFinish, pending, pendingSets }: { onFinish: (notes: string) => void; pending: boolean; pendingSets: number }) {
  const [notes, setNotes] = useState("");
  return (
    <Dialog title="Concluir treino" trigger={<Button>Concluir treino</Button>}>
      <div className="flex flex-col gap-4">
        {pendingSets > 0 ? (
          <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
            {pendingSets} série(s) não registrada(s) ficarão marcadas como puladas.
          </p>
        ) : null}
        <Field label="Como foi o treino?">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Energia, dores, ajustes para a próxima vez…" />
        </Field>
        <Button size="lg" disabled={pending} onClick={() => onFinish(notes)}>
          {pending ? "Salvando…" : "Concluir"}
        </Button>
      </div>
    </Dialog>
  );
}
