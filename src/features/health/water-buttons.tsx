"use client";

import { Droplet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Bar, Button, Input } from "@/components/ui/primitives";
import { sendOrQueue } from "@/lib/offline/queue";
import { logWaterOffline } from "./actions";

/** Registro de água em 1 toque. Funciona offline (fila de sincronização). */
export function WaterButtons({
  buttons,
  totalMl,
  goalMl,
  compact,
}: {
  buttons: number[];
  totalMl: number;
  goalMl: number;
  compact?: boolean;
}) {
  const router = useRouter();
  const [extra, setExtra] = useState(0);
  const [custom, setCustom] = useState("");
  const [, start] = useTransition();
  const total = totalMl + extra;

  async function add(ml: number) {
    if (!Number.isInteger(ml) || ml < 1 || ml > 5000) {
      toast.error("Quantidade inválida");
      return;
    }
    setExtra((e) => e + ml);
    const r = await sendOrQueue("water", { amount_ml: ml, client_id: crypto.randomUUID(), logged_at: new Date().toISOString() }, (p) =>
      logWaterOffline(p),
    );
    if (!r.ok) {
      setExtra((e) => e - ml);
      toast.error(r.error ?? "Não foi possível registrar");
      return;
    }
    toast.success(r.queued ? `+${ml} ml (salvo offline)` : `+${ml} ml`);
    if (!r.queued)
      start(() => {
        router.refresh();
        setExtra(0);
      });
  }

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="flex items-center gap-1.5 text-sm">
          <Droplet size={15} className="text-info" />
          <span className="tabular font-semibold">{(total / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} L</span>
          <span className="text-muted">de {(goalMl / 1000).toLocaleString("pt-BR")} L</span>
        </span>
        {goalMl > 0 && total >= goalMl ? <span className="text-xs font-medium text-accent">Meta atingida</span> : null}
      </div>
      <Bar value={total} max={goalMl || 1} />
      <div className="mt-3 flex flex-wrap gap-2">
        {buttons.map((ml) => (
          <Button key={ml} variant="outline" size={compact ? "sm" : "md"} onClick={() => add(ml)}>
            +{ml} ml
          </Button>
        ))}
        {!compact ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add(Number(custom));
              setCustom("");
            }}
          >
            <Input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              inputMode="numeric"
              placeholder="ml"
              className="h-10 w-20"
              aria-label="Quantidade personalizada em ml"
            />
            <Button type="submit" variant="secondary">
              Adicionar
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
