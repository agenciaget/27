import { addDays, addMonths, endOfMonth, formatMonth, formatShort, isYmd, startOfMonth, startOfWeek, startOfYear, type YMD } from "@/domain/dates";

export type Period = "week" | "month" | "year";
export const PERIOD_SLUG: Record<string, Period> = { semana: "week", mes: "month", ano: "year" };
export const SLUG_OF: Record<Period, string> = { week: "semana", month: "mes", year: "ano" };

/** Perguntas da revisão (PARTE 11 da especificação). A chave vira o campo `q_<chave>`. */
export const QUESTIONS: Record<Period, { key: string; label: string; hint?: string }[]> = {
  week: [
    { key: "concluido", label: "O que foi concluído?" },
    { key: "objetivos", label: "Quais objetivos avançaram?" },
    { key: "habitos", label: "Quais hábitos foram consistentes?" },
    { key: "saude", label: "Como foi a alimentação e a atividade física?" },
    { key: "gastos", label: "Como foram os gastos?" },
    { key: "pendente", label: "O que ficou pendente?" },
    { key: "prioridades", label: "O que precisa ser prioridade na próxima semana?" },
    { key: "decisoes", label: "Notas e decisões para a próxima semana" },
  ],
  month: [
    { key: "objetivos", label: "Objetivos e projetos: como avançaram?" },
    { key: "habitos", label: "Hábitos e consistência" },
    { key: "saude", label: "Alimentação, peso, treinos e atividades" },
    { key: "financas", label: "Receitas, despesas e patrimônio" },
    { key: "conquistas", label: "Principais conquistas" },
    { key: "aprendizados", label: "Dificuldades e aprendizados" },
    { key: "prioridades", label: "Prioridades do próximo mês" },
  ],
  year: [
    { key: "objetivos", label: "Objetivos atingidos e não atingidos" },
    { key: "areas", label: "Evolução por área da vida" },
    { key: "habitos", label: "Hábitos construídos ou abandonados" },
    { key: "financas", label: "Evolução financeira" },
    { key: "experiencias", label: "Experiências realizadas e principais marcos" },
    { key: "aprendizados", label: "Aprendizados" },
    { key: "proximo", label: "Planejamento do próximo ano" },
  ],
};

export function periodRange(period: Period, start: YMD): { from: YMD; to: YMD } {
  if (period === "week") return { from: start, to: addDays(start, 6) };
  if (period === "month") return { from: start, to: endOfMonth(start) };
  return { from: start, to: addDays(addMonths(start, 12), -1) };
}

export function normalizeStart(period: Period, ymd: YMD): YMD {
  return period === "week" ? startOfWeek(ymd) : period === "month" ? startOfMonth(ymd) : startOfYear(ymd);
}

export function periodLabel(period: Period, start: YMD): string {
  const { to } = periodRange(period, start);
  if (period === "week") return `Semana de ${formatShort(start)} a ${formatShort(to)}`;
  if (period === "month") return formatMonth(start).replace(/^./, (c) => c.toUpperCase());
  return `Ano de ${start.slice(0, 4)}`;
}

export function parsePeriodParams(slug: string, start: string): { period: Period; start: YMD } | null {
  const period = PERIOD_SLUG[slug];
  if (!period || !isYmd(start)) return null;
  return { period, start: normalizeStart(period, start) };
}

export function previousStart(period: Period, start: YMD): YMD {
  return period === "week" ? addDays(start, -7) : addMonths(start, period === "month" ? -1 : -12);
}
