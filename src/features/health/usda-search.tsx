"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui/primitives";
import { importUsdaFood, searchUsda } from "./actions";

type Result = { fdcId: number; name: string; dataType: string; kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null };

/** Fonte complementar: o USDA busca em inglês (ex.: "oats", "whey protein"). */
export function UsdaSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Result[]>([]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await searchUsda(q);
            if (!r.ok) toast.error(r.error);
            else setItems(r.foods);
          });
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar em inglês (ex.: oats raw)" />
        <Button type="submit" disabled={pending}>
          {pending ? "…" : "Buscar"}
        </Button>
      </form>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((f) => (
          <li key={f.fdcId} className="flex flex-col gap-2 py-3">
            <div className="text-sm">{f.name}</div>
            <div className="text-xs text-muted">
              {f.dataType} · por 100 g: {f.kcal ?? "—"} kcal · P {f.protein_g ?? "—"} · C {f.carb_g ?? "—"} · G {f.fat_g ?? "—"}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Nome em português"
                value={names[f.fdcId] ?? ""}
                onChange={(e) => setNames({ ...names, [f.fdcId]: e.target.value })}
                className="h-9 text-sm"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  start(async () => {
                    const r = await importUsdaFood(f.fdcId, names[f.fdcId] ?? "");
                    if (r.ok) {
                      toast.success(r.message ?? "Importado");
                      router.push(`/saude/alimentos/${r.id}`);
                    } else toast.error(r.error);
                  })
                }
              >
                Importar
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
