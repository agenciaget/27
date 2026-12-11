import { cn } from "./primitives";

/**
 * Gráficos mínimos em SVG: linha (evolução) e barras horizontais (comparação).
 * Sem biblioteca: leves, acessíveis e coerentes com o design.
 */
export function LineChart({
  points,
  height = 140,
  format = (v: number) => String(v),
  className,
  label,
}: {
  points: { x: string; y: number; label?: string }[];
  height?: number;
  format?: (v: number) => string;
  className?: string;
  label: string;
}) {
  if (points.length < 2) {
    return <p className="text-sm text-muted">Registros insuficientes para mostrar a evolução (mínimo 2).</p>;
  }
  const w = 600;
  const pad = { t: 12, r: 8, b: 22, l: 8 };
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.1;
  max += span * 0.1;
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (height - pad.t - pad.b);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const first = points[0];
  return (
    <figure className={cn("w-full", className)}>
      <svg viewBox={`0 0 ${w} ${height}`} className="h-auto w-full" role="img" aria-label={label}>
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.y)} r={points.length > 40 ? 0 : 3} fill="var(--surface)" stroke="var(--accent)" strokeWidth={1.5} vectorEffect="non-scaling-stroke">
            <title>{`${p.label ?? p.x}: ${format(p.y)}`}</title>
          </circle>
        ))}
        <text x={pad.l} y={height - 4} fontSize={11} fill="var(--faint)">{first.label ?? first.x}</text>
        <text x={w - pad.r} y={height - 4} fontSize={11} fill="var(--faint)" textAnchor="end">{last.label ?? last.x}</text>
      </svg>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

export function BarList({
  items,
  format = (v: number) => String(v),
  max: maxProp,
}: {
  items: { label: string; value: number; hint?: string; tone?: "ok" | "warn" | "danger" | "neutral" }[];
  format?: (v: number) => string;
  max?: number;
}) {
  const max = maxProp ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((it) => {
        const color = { ok: "bg-accent", warn: "bg-warn", danger: "bg-danger", neutral: "bg-fg/30" }[it.tone ?? "ok"];
        return (
          <li key={it.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">{it.label}</span>
              <span className="tabular shrink-0 text-muted">
                {format(it.value)}
                {it.hint ? <span className="ml-2 text-xs text-faint">{it.hint}</span> : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(100, (it.value / max) * 100))}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Colunas verticais simples (ex.: 7 dias da semana). */
export function Columns({
  items,
  format = (v: number) => String(v),
  target,
  height = 96,
}: {
  items: { label: string; value: number }[];
  format?: (v: number) => string;
  target?: number;
  height?: number;
}) {
  const max = Math.max(1, target ?? 0, ...items.map((i) => i.value));
  return (
    <div className="flex items-end gap-1.5" style={{ height: height + 20 }}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1" title={`${it.label}: ${format(it.value)}`}>
          <div className="relative flex w-full items-end" style={{ height }}>
            {target ? (
              <div className="absolute inset-x-0 border-t border-dashed border-line-strong" style={{ bottom: (target / max) * height }} />
            ) : null}
            <div
              className={cn("w-full rounded-md", target && it.value >= target ? "bg-accent" : "bg-fg/25")}
              style={{ height: Math.max(2, (it.value / max) * height) }}
            />
          </div>
          <span className="text-[10px] text-faint">{it.label}</span>
        </div>
      ))}
    </div>
  );
}
