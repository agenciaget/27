/**
 * Datas de calendário como strings "YYYY-MM-DD" (sem fuso). Instantes em Date/ISO.
 * O "hoje" é sempre calculado no fuso do perfil do usuário, nunca no fuso do servidor.
 */

export type YMD = string;

export const DEFAULT_TZ = "America/Sao_Paulo";

/** Data local (YYYY-MM-DD) de um instante em um fuso. */
export function toLocalDate(instant: Date | string | number, timeZone = DEFAULT_TZ): YMD {
  const d = instant instanceof Date ? instant : new Date(instant);
  // en-CA produz "YYYY-MM-DD"
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function todayIn(timeZone = DEFAULT_TZ, now: Date = new Date()): YMD {
  return toLocalDate(now, timeZone);
}

/** Hora local "HH:MM" de um instante. */
export function toLocalTime(instant: Date | string, timeZone = DEFAULT_TZ): string {
  const d = instant instanceof Date ? instant : new Date(instant);
  return new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

function parse(ymd: YMD): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): YMD {
  return d.toISOString().slice(0, 10);
}

export function isYmd(s: unknown): s is YMD {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return fmt(parse(s)) === s;
}

export function addDays(ymd: YMD, n: number): YMD {
  const d = parse(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Soma meses mantendo o dia, limitado ao último dia do mês (31/01 + 1 = 28 ou 29/02). */
export function addMonths(ymd: YMD, n: number, keepDay?: number): YMD {
  const [y, m, d] = ymd.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const day = Math.min(keepDay ?? d, daysInMonth(ny, nm));
  return `${ny}-${String(nm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function startOfMonth(ymd: YMD): YMD {
  return `${ymd.slice(0, 7)}-01`;
}

export function endOfMonth(ymd: YMD): YMD {
  const [y, m] = ymd.split("-").map(Number);
  return `${ymd.slice(0, 7)}-${String(daysInMonth(y, m)).padStart(2, "0")}`;
}

export function startOfYear(ymd: YMD): YMD {
  return `${ymd.slice(0, 4)}-01-01`;
}

/** 0 = domingo … 6 = sábado */
export function weekday(ymd: YMD): number {
  return parse(ymd).getUTCDay();
}

/** Semana começa na segunda-feira. */
export function startOfWeek(ymd: YMD): YMD {
  const wd = weekday(ymd);
  return addDays(ymd, wd === 0 ? -6 : 1 - wd);
}

export function diffDays(from: YMD, to: YMD): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
}

export function eachDay(from: YMD, to: YMD): YMD[] {
  const out: YMD[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function minYmd(a: YMD, b: YMD): YMD {
  return a < b ? a : b;
}

export function maxYmd(a: YMD, b: YMD): YMD {
  return a > b ? a : b;
}

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function weekdayName(ymd: YMD): string {
  return WEEKDAYS[weekday(ymd)];
}

export function monthName(month1: number): string {
  return MONTHS[month1 - 1];
}

/** "quinta, 11 de dezembro" */
export function formatLong(ymd: YMD): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${weekdayName(ymd)}, ${d} de ${MONTHS[m - 1]}`;
}

/** "11/12" ou "11/12/2026" */
export function formatShort(ymd: YMD, withYear = false): string {
  const [y, m, d] = ymd.split("-");
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** "dezembro de 2026" */
export function formatMonth(ymd: YMD): string {
  const [y, m] = ymd.split("-").map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
}

/** Descrição relativa curta: hoje, amanhã, ontem, ou data. */
export function relativeLabel(ymd: YMD, today: YMD): string {
  const diff = diffDays(today, ymd);
  if (diff === 0) return "hoje";
  if (diff === 1) return "amanhã";
  if (diff === -1) return "ontem";
  if (diff > 1 && diff < 7) return weekdayName(ymd);
  return formatShort(ymd, ymd.slice(0, 4) !== today.slice(0, 4));
}

export function greeting(now: Date, timeZone = DEFAULT_TZ): string {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hour12: false }).format(now),
  ) % 24;
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}
