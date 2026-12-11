import { addDays, type YMD } from "./dates";

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function easter(year: number): YMD {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export interface Holiday {
  date: YMD;
  name: string;
  /** feriado nacional ou ponto facultativo */
  optional: boolean;
}

/** Feriados nacionais do Brasil (Lei 662/1949, 6.802/1980, 14.759/2023) e pontos facultativos usuais. */
export function brazilHolidays(year: number): Holiday[] {
  const fixed: [string, string][] = [
    ["01-01", "Confraternização Universal"],
    ["04-21", "Tiradentes"],
    ["05-01", "Dia do Trabalho"],
    ["09-07", "Independência do Brasil"],
    ["10-12", "Nossa Senhora Aparecida"],
    ["11-02", "Finados"],
    ["11-15", "Proclamação da República"],
    ["11-20", "Dia Nacional de Zumbi e da Consciência Negra"],
    ["12-25", "Natal"],
  ];
  const e = easter(year);
  const list: Holiday[] = [
    ...fixed.map(([md, name]) => ({ date: `${year}-${md}`, name, optional: false })),
    { date: addDays(e, -48), name: "Carnaval (segunda)", optional: true },
    { date: addDays(e, -47), name: "Carnaval (terça)", optional: true },
    { date: addDays(e, -46), name: "Quarta-feira de Cinzas (até 14h)", optional: true },
    { date: addDays(e, -2), name: "Sexta-feira Santa", optional: false },
    { date: addDays(e, 60), name: "Corpus Christi", optional: true },
  ];
  return list.sort((a, b) => a.date.localeCompare(b.date));
}
