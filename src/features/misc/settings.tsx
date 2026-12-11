"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Button, Checkbox, cn, Field, Input, Row } from "@/components/ui/primitives";
import type { ActionResult } from "@/lib/actions";
import type { Profile } from "@/lib/types";
import { addSimpleItem, moveSimpleItem, renameSimpleItem, saveSettings, toggleSimpleItem } from "./actions";

const ZONES = ["America/Sao_Paulo", "America/Manaus", "America/Cuiaba", "America/Belem", "America/Fortaleza", "America/Recife", "America/Rio_Branco", "America/Noronha", "Europe/Lisbon", "UTC"];

export function SettingsForm({ profile }: { profile: Profile }) {
  return (
    <ActionForm action={saveSettings} reset={false}>
      <Row>
        <Field label="Seu nome">
          <Input name="display_name" defaultValue={profile.display_name ?? ""} />
        </Field>
        <Field label="Fuso horário" hint="Define o que é “hoje”">
          <Input name="timezone" defaultValue={profile.timezone} list="zones" required />
          <datalist id="zones">
            {ZONES.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </Field>
      </Row>
      <Row>
        <Field label="Meta de água (ml)">
          <Input name="water_goal_ml" inputMode="numeric" defaultValue={profile.water_goal_ml} required />
        </Field>
        <Field label="Botões de água (ml)" hint="Separados por vírgula">
          <Input name="water_buttons" defaultValue={profile.water_buttons.join(", ")} required />
        </Field>
      </Row>
      <Row>
        <Field label="Descanso padrão no treino (s)">
          <Input name="rest_default_sec" inputMode="numeric" defaultValue={profile.rest_default_sec} required />
        </Field>
        <div className="flex items-end pb-2">
          <Checkbox name="track_rir" defaultChecked={profile.track_rir} label="Registrar RIR nas séries" />
        </div>
      </Row>
      <SubmitButton>Salvar ajustes</SubmitButton>
    </ActionForm>
  );
}

export function ThemeToggle() {
  const stored = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    },
    () => localStorage.getItem("theme") ?? "system",
    () => "system",
  );
  const [chosen, setTheme] = useState<string | null>(null);
  const theme = chosen ?? stored;
  const apply = (t: string) => {
    setTheme(t);
    if (t === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", t);
    const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  };
  return (
    <div className="grid w-full max-w-sm grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1 text-sm">
      {[
        ["system", "Automático"],
        ["light", "Claro"],
        ["dark", "Escuro"],
      ].map(([v, l]) => (
        <button key={v} type="button" onClick={() => apply(v)} className={cn("rounded-lg py-1.5", theme === v ? "bg-surface font-medium shadow-sm" : "text-muted")}>
          {l}
        </button>
      ))}
    </div>
  );
}

type Table = "meal_types" | "life_areas" | "contexts";

export function SimpleListEditor({ table, items }: { table: Table; items: { id: string; name: string; enabled: boolean }[] }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const run = (fn: () => Promise<ActionResult>, ok?: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error);
      else if (ok) toast.success(ok);
    });

  return (
    <div>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {items.map((it, i) => (
          <li key={it.id} className={cn("flex items-center gap-1 px-4 py-2", !it.enabled && "opacity-50")}>
            <span className="min-w-0 flex-1 truncate text-sm">{it.name}</span>
            <Button size="icon" variant="ghost" title="Renomear" disabled={pending} onClick={() => {
              const n = window.prompt("Novo nome", it.name);
              if (n && n.trim() && n !== it.name) run(() => renameSimpleItem(table, it.id, n));
            }}>
              <Pencil size={14} />
            </Button>
            <Button size="icon" variant="ghost" title="Subir" disabled={pending || i === 0} onClick={() => run(() => moveSimpleItem(table, it.id, -1))}>
              <ArrowUp size={14} />
            </Button>
            <Button size="icon" variant="ghost" title="Descer" disabled={pending || i === items.length - 1} onClick={() => run(() => moveSimpleItem(table, it.id, 1))}>
              <ArrowDown size={14} />
            </Button>
            <Button size="icon" variant="ghost" title={it.enabled ? "Ocultar" : "Reativar"} disabled={pending} onClick={() => run(() => toggleSimpleItem(table, it.id, !it.enabled))}>
              {it.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          run(() => addSimpleItem(table, name), "Adicionado");
          setName("");
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Adicionar…" />
        <Button type="submit" variant="outline" disabled={pending}>
          Adicionar
        </Button>
      </form>
    </div>
  );
}
