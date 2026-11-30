/** Display formatting. Money in the engine is integer cents; everything here takes cents. */

const MINUS = "−"; // a true minus sign reads better than a hyphen next to digits

const full = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const exact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function withSign(text: string, value: number, signed: boolean): string {
  if (!signed) return text;
  if (value > 0) return `+${text}`;
  if (value < 0) return `${MINUS}${text}`;
  return text;
}

export function formatMoney(
  cents: number,
  options: { compact?: boolean; signed?: boolean } = {},
): string {
  const dollars = cents / 100;
  const abs = Math.abs(dollars);
  let body: string;
  if (options.compact && abs >= 10_000) {
    body = `$${(abs / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  } else {
    body = full.format(abs);
  }
  if (!options.signed) {
    return dollars < 0 ? `${MINUS}${body}` : body;
  }
  return withSign(body, dollars, true);
}

/** 0.12 becomes "12%". */
export function formatPercent(
  ratio: number,
  options: { signed?: boolean; digits?: number } = {},
): string {
  const digits = options.digits ?? 0;
  const body = `${Math.abs(ratio * 100).toFixed(digits)}%`;
  if (options.signed) return withSign(body, ratio, true);
  return ratio < 0 ? `${MINUS}${body}` : body;
}

/** A signed number such as "−9.6" or "+1.0". */
export function formatSigned(value: number, digits = 1): string {
  return withSign(Math.abs(value).toFixed(digits), value, true);
}

/** Money to the cent, for per-unit figures such as a cost per cup: "$1.62". */
export function formatMoneyPrecise(cents: number): string {
  const body = `$${(Math.abs(cents) / 100).toFixed(2)}`;
  return cents < 0 ? `${MINUS}${body}` : body;
}

/**
 * Money to the cent with thousands separators: "$1,320.50". For a table whose lines must add up
 * to its total on screen, where rounding each line to whole dollars would make them disagree.
 */
export function formatMoneyExact(cents: number, options: { signed?: boolean } = {}): string {
  const dollars = cents / 100;
  const body = exact.format(Math.abs(dollars));
  if (options.signed) return withSign(body, dollars, true);
  return dollars < 0 ? `${MINUS}${body}` : body;
}
