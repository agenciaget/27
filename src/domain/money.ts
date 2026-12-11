/**
 * Dinheiro sempre em centavos inteiros. Nunca usar float para somar valores.
 */

/** Converte texto digitado ("1.234,56", "1234.56", "12", "R$ 9,90") em centavos. */
export function parseMoneyToCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  let s = input.trim().replace(/R\$\s?/i, "").replace(/\s/g, "");
  if (!s) return null;
  const negative = s.startsWith("-");
  if (negative) s = s.slice(1);
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart: string;
  let decPart = "";
  if (lastComma > lastDot) {
    // vírgula é decimal (pt-BR)
    intPart = s.slice(0, lastComma).replace(/\./g, "");
    decPart = s.slice(lastComma + 1);
  } else if (lastDot > lastComma) {
    // "1.234" / "1.234.567" = milhar pt-BR; "12.5" / "1234.56" = decimal
    if (lastComma === -1 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
      intPart = s.replace(/\./g, "");
    } else {
      intPart = s.slice(0, lastDot).replace(/[.,]/g, "");
      decPart = s.slice(lastDot + 1);
    }
  } else {
    intPart = s;
  }
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(decPart) || (intPart === "" && decPart === "")) return null;
  if (decPart.length > 2) return null;
  const cents = Number(intPart || "0") * 100 + Number((decPart + "00").slice(0, 2));
  return negative ? -cents : cents;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatCents(cents: number): string {
  return brl.format(cents / 100);
}

/** Valor para preencher um input ("1234,56"). */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Divide um total em N parcelas inteiras. A diferença de centavos vai para a primeira parcela,
 * garantindo que a soma das parcelas seja exatamente o total.
 */
export function splitInstallments(totalCents: number, count: number): number[] {
  if (!Number.isInteger(totalCents) || totalCents <= 0) throw new Error("Total inválido");
  if (!Number.isInteger(count) || count < 1) throw new Error("Número de parcelas inválido");
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + remainder : base));
}

export function sumCents(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

/** Percentual com 1 casa (0–100+), seguro para divisor zero. */
export function percent(part: number, whole: number): number | null {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}
