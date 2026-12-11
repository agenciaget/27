import { describe, expect, it } from "vitest";
import { addDays, addMonths, endOfMonth, isYmd, relativeLabel, startOfWeek, toLocalDate } from "./dates";
import { consistency, currentRun, isScheduledOn, parseSchedule } from "./habits";
import { estimateEnergy, nutrientsFor, progress, resolveAmount, sumNutrients } from "./nutrition";
import { nextOccurrence } from "./recurrence";
import { daysAway, shouldOfferResume, suggestRestart } from "./resume";
import {
  adjustRest,
  bestSet,
  estimated1RM,
  nextPendingSet,
  parseRepsTarget,
  restEndsAtFrom,
  restRemaining,
  volumeKg,
  type SetRow,
} from "./training";

describe("datas e fuso horário", () => {
  it("registro às 23h30 em São Paulo cai no dia local, não no UTC", () => {
    // 23:30 de 10/03 em SP = 02:30 UTC de 11/03
    expect(toLocalDate(new Date("2027-03-11T02:30:00Z"), "America/Sao_Paulo")).toBe("2027-03-10");
  });
  it("aritmética de datas", () => {
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(startOfWeek("2027-03-14")).toBe("2027-03-08"); // domingo → segunda anterior
    expect(isYmd("2027-02-30")).toBe(false);
    expect(relativeLabel("2027-03-11", "2027-03-10")).toBe("amanhã");
  });
});

describe("nutrição", () => {
  const pao = { kcal: 299.81, protein_g: 7.95, carb_g: 58.65, fat_g: 3.1, base_unit: "g" as const };

  it("calcula por quantidade em gramas", () => {
    const n = nutrientsFor(pao, 50);
    expect(n.kcal).toBeCloseTo(149.91, 2);
    expect(n.protein_g).toBeCloseTo(3.98, 2);
  });

  it("usa conversão específica do alimento para unidades", () => {
    const r = resolveAmount(pao, 2, "p1", [{ id: "p1", label: "unidade (50 g)", amount: 50 }]);
    expect(r).toEqual({ ok: true, baseAmount: 100, unitLabel: "unidade (50 g)" });
  });

  it("recusa unidade sem conversão cadastrada (não presume peso)", () => {
    const r = resolveAmount(pao, 2, "fatia", []);
    expect(r.ok).toBe(false);
  });

  it("dado indisponível não vira zero silencioso", () => {
    const leite = { kcal: null, protein_g: null, carb_g: null, fat_g: null };
    const total = sumNutrients([nutrientsFor(pao, 100), nutrientsFor(leite, 200)]);
    expect(total.kcal).toBe(300);
    expect(total.incompleteItems).toBe(1);
  });

  it("soma refeição e dia", () => {
    const a = nutrientsFor(pao, 100);
    const b = nutrientsFor({ kcal: 100, protein_g: 10, carb_g: 0, fat_g: 5 }, 150);
    expect(sumNutrients([a, b])).toMatchObject({ kcal: 450, protein_g: 23, fat_g: 10.6 });
  });

  it("progresso mostra quanto falta e quanto ultrapassou", () => {
    expect(progress(1800, 2500)).toMatchObject({ remaining: 700, pct: 72 });
    expect(progress(2700, 2500).remaining).toBe(-200);
    expect(progress(100, null).pct).toBeNull();
  });

  it("estimativa energética é coerente e rotulada", () => {
    const e = estimateEnergy({ sex: "male", age: 25, weightKg: 70, heightCm: 178, activity: "moderate", goal: "gain" });
    expect(e.bmr).toBe(Math.round(10 * 70 + 6.25 * 178 - 5 * 25 + 5));
    expect(e.targetKcal).toBeGreaterThan(e.tdee);
    expect(e.method).toMatch(/Estimativa/);
    expect(e.protein_g * 4 + e.fat_g * 9 + e.carb_g * 4).toBeLessThanOrEqual(e.targetKcal + 10);
  });
});

describe("treino", () => {
  it("timer baseado em horário sobrevive a app fechado", () => {
    const start = new Date("2027-03-10T10:00:00Z");
    const ends = restEndsAtFrom(90, start);
    expect(restRemaining(ends, new Date("2027-03-10T10:00:30Z"))).toBe(60);
    // app fechado por 5 minutos: descanso terminou, sem valores negativos
    expect(restRemaining(ends, new Date("2027-03-10T10:05:00Z"))).toBe(0);
  });
  it("ajuste de descanso (+30 s / −30 s)", () => {
    const now = new Date("2027-03-10T10:00:00Z");
    const ends = restEndsAtFrom(60, now);
    expect(restRemaining(adjustRest(ends, 30, now), now)).toBe(90);
    expect(restRemaining(adjustRest(ends, -90, now), now)).toBe(0);
  });
  const sets: SetRow[] = [
    { exercise_id: "e1", exercise_position: 0, set_number: 1, reps: 10, load_kg: 40, status: "done" },
    { exercise_id: "e1", exercise_position: 0, set_number: 2, reps: 8, load_kg: 45, status: "done" },
    { exercise_id: "e1", exercise_position: 0, set_number: 3, reps: null, load_kg: null, status: "planned" },
    { exercise_id: "e2", exercise_position: 1, set_number: 1, reps: 12, load_kg: 20, status: "skipped" },
  ];
  it("volume considera apenas séries confirmadas", () => {
    expect(volumeKg(sets)).toBe(400 + 360);
  });
  it("próxima série pendente respeita a ordem", () => {
    expect(nextPendingSet(sets)?.set_number).toBe(3);
  });
  it("melhor série por 1RM estimado", () => {
    expect(bestSet(sets)?.load_kg).toBe(45);
    expect(estimated1RM(100, 1)).toBe(100);
    expect(estimated1RM(100, 20)).toBeNull();
  });
  it("faixa de repetições", () => {
    expect(parseRepsTarget("8-12")).toEqual({ min: 8, max: 12 });
    expect(parseRepsTarget("10")).toEqual({ min: 10, max: 10 });
    expect(parseRepsTarget("x")).toBeNull();
  });
});

describe("hábitos", () => {
  const daily = { kind: "build" as const, schedule: { type: "daily" as const }, start_date: "2027-03-01" };

  it("dias sem registro não são falhas: aparecem só como 'não registrado'", () => {
    const c = consistency(daily, [{ log_date: "2027-03-01", status: "done" }], "2027-03-01", "2027-03-07");
    expect(c).toMatchObject({ scheduled: 7, positive: 1, logged: 1 });
  });

  it("dias específicos da semana", () => {
    const h = { ...daily, schedule: parseSchedule({ type: "weekdays", days: [1, 3, 5] }) };
    expect(isScheduledOn(h, "2027-03-01")).toBe(true); // segunda
    expect(isScheduledOn(h, "2027-03-02")).toBe(false);
  });

  it("meta semanal (3× por semana)", () => {
    const h = { ...daily, schedule: parseSchedule({ type: "times_per_week", times: 3 }) };
    const logs = ["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04"].map((d) => ({ log_date: d, status: "done" as const }));
    const c = consistency(h, logs, "2027-03-01", "2027-03-07");
    expect(c.scheduled).toBe(3);
    expect(c.positive).toBe(3);
    expect(c.rate).toBe(100);
  });

  it("hábito a reduzir conta ocorrências", () => {
    const h = { ...daily, kind: "reduce" as const };
    const c = consistency(
      h,
      [
        { log_date: "2027-03-01", status: "occurred" },
        { log_date: "2027-03-02", status: "avoided" },
      ],
      "2027-03-01",
      "2027-03-07",
    );
    expect(c.occurrences).toBe(1);
    expect(c.positive).toBe(1);
  });

  it("sequência atual não quebra por hoje ainda não registrado", () => {
    const logs = [{ log_date: "2027-03-08", status: "done" as const }, { log_date: "2027-03-09", status: "done" as const }];
    expect(currentRun(daily, logs, "2027-03-10")).toBe(2);
  });
});

describe("recorrência e retomada", () => {
  it("próxima ocorrência", () => {
    expect(nextOccurrence({ type: "daily" }, "2027-03-10")).toBe("2027-03-11");
    expect(nextOccurrence({ type: "weekly", days: [1] }, "2027-03-10")).toBe("2027-03-15");
    expect(nextOccurrence({ type: "monthly", day: 31 }, "2027-01-31")).toBe("2027-02-28");
  });
  it("oferece retomada após 3 dias sem abrir", () => {
    expect(daysAway("2027-03-01", "2027-03-05")).toBe(4);
    expect(shouldOfferResume("2027-03-01", "2027-03-05")).toBe(true);
    expect(shouldOfferResume("2027-03-04", "2027-03-05")).toBe(false);
    expect(shouldOfferResume(null, "2027-03-05")).toBe(false);
  });
  it("sugere poucas prioridades", () => {
    const tasks = [
      { id: "a", priority: 3, due_date: "2027-01-01" },
      { id: "b", priority: 1, due_date: "2027-02-01" },
      { id: "c", priority: 1, due_date: "2027-01-15" },
      { id: "d", priority: 2, due_date: null },
    ];
    expect(suggestRestart(tasks).map((t) => t.id)).toEqual(["c", "b", "d"]);
  });
});

import { brazilHolidays, easter } from "./holidays";
describe("feriados", () => {
  it("Páscoa em anos conhecidos", () => {
    expect(easter(2024)).toBe("2024-03-31");
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
  });
  it("feriados móveis de 2027", () => {
    const h = brazilHolidays(2027);
    expect(h.find((x) => x.name === "Sexta-feira Santa")?.date).toBe("2027-03-26");
    expect(h.find((x) => x.name === "Carnaval (terça)")?.date).toBe("2027-02-09");
    expect(h.find((x) => x.name === "Corpus Christi")?.date).toBe("2027-05-27");
  });
});
