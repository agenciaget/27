import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { addMonths, formatMonth } from "@/domain/dates";

/** Navegação de mês via ?mes=YYYY-MM preservando outros filtros. */
export function MonthNav({ month, path, params = {} }: { month: string; path: string; params?: Record<string, string | undefined> }) {
  const href = (m: string) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("mes", m.slice(0, 7));
    return `${path}?${q.toString()}`;
  };
  return (
    <div className="mb-6 flex items-center gap-2">
      <Link href={href(addMonths(month, -1))} className="rounded-lg p-2 text-muted hover:bg-surface-2" aria-label="Mês anterior">
        <ChevronLeft size={18} />
      </Link>
      <span className="min-w-40 text-center font-medium capitalize">{formatMonth(month)}</span>
      <Link href={href(addMonths(month, 1))} className="rounded-lg p-2 text-muted hover:bg-surface-2" aria-label="Próximo mês">
        <ChevronRight size={18} />
      </Link>
    </div>
  );
}
