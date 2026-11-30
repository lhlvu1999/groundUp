import type { TesterResult } from "./driver";
import { PERSONAS } from "./personas";

/** A readable summary of a batch: what each kind of tester did, and every problem found once. */
export function renderTesterReport(results: TesterResult[]): string {
  const lines: string[] = [];
  const total = results.length;
  const reached = results.filter((r) => r.outcome === "complete" || r.outcome === "bankrupt");
  const withProblems = results.filter((r) => r.problems.length > 0);
  lines.push(
    `Synthetic testers: ${total} runs, ${reached.length} reached the end screen, ${withProblems.length} with problems`,
  );
  lines.push("");

  const businesses = [...new Set(results.map((r) => r.business))];
  const showBusiness = businesses.length > 1;
  const label = (b: string) => (b === "online_store" ? "online store" : "coffee shop");

  const rows = businesses
    .flatMap((business) => PERSONAS.map((p) => ({ business, p })))
    .map(({ business, p }) => {
      const mine = results.filter((r) => r.persona === p.id && r.business === business);
      if (mine.length === 0) return null;
      const count = (f: (r: TesterResult) => boolean) => mine.filter(f).length;
      const mean = (f: (r: TesterResult) => number) =>
        mine.reduce((a, r) => a + f(r), 0) / mine.length;
      return [
        ...(showBusiness ? [label(business)] : []),
        p.id,
        String(mine.length),
        String(count((r) => r.outcome === "complete")),
        String(count((r) => r.outcome === "bankrupt")),
        String(count((r) => r.outcome === "running" || r.outcome === "none")),
        mean((r) => r.decisions).toFixed(1),
        mean((r) => r.automatic).toFixed(1),
        String(count((r) => r.problems.length > 0)),
      ];
    })
    .filter((r): r is string[] => r !== null);
  const header = [
    ...(showBusiness ? ["business"] : []),
    "tester",
    "runs",
    "finished",
    "out of cash",
    "stopped early",
    "chose",
    "by default",
    "with problems",
  ];
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r[i] as string).length)),
  );
  const fmt = (cells: string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i] as number))
      .join("  ")
      .trimEnd();
  lines.push(fmt(header));
  for (const row of rows) lines.push(fmt(row));

  const byBudget = new Map<string, { n: number; bankrupt: number }>();
  for (const r of results) {
    const key = `${showBusiness ? `${label(r.business)} ` : ""}${r.budget ?? "unknown"}`;
    const entry = byBudget.get(key) ?? { n: 0, bankrupt: 0 };
    entry.n++;
    if (r.outcome === "bankrupt") entry.bankrupt++;
    byBudget.set(key, entry);
  }
  lines.push("");
  lines.push(
    "Out of cash by budget: " +
      [...byBudget].map(([b, e]) => `${b} ${e.bankrupt}/${e.n}`).join(", "),
  );

  const problems = new Map<string, { count: number; who: Set<string>; example: string }>();
  for (const r of results) {
    for (const p of r.problems) {
      const e = problems.get(p) ?? {
        count: 0,
        who: new Set<string>(),
        example: `${r.persona} seed ${r.seed}${showBusiness ? ` (${label(r.business)})` : ""}`,
      };
      e.count++;
      e.who.add(r.persona);
      problems.set(p, e);
    }
  }
  lines.push("");
  if (problems.size === 0) {
    lines.push("No problems found.");
  } else {
    lines.push(`Problems (${problems.size} distinct):`);
    for (const [text, e] of [...problems].sort((a, b) => b[1].count - a[1].count)) {
      lines.push(`  x${e.count}  ${text}`);
      lines.push(`        first seen: ${e.example}; testers: ${[...e.who].join(", ")}`);
    }
  }
  return lines.join("\n");
}
