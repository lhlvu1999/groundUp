import { formatMoneyExact, formatPercent } from "../../lib/format";
import type { MoneyTableData } from "../../lib/moneyTable";

/**
 * Last week's profit, line by line: what came in, each cost, and what was left. A real table
 * (row headers, a caption, a total row), folded away until asked for so the page stays short.
 * Money out shows as a negative number, so no meaning rests on colour.
 */
export function MoneyTable({
  data,
  onOpen,
}: {
  data: MoneyTableData;
  /** Called when the player opens it. */
  onOpen?: () => void;
}) {
  const { rows, profit, sales } = data;
  const share = (amount: number): string =>
    sales > 0 ? formatPercent(amount / sales, { signed: false }) : "n/a";

  return (
    <details
      className="gu-money"
      onToggle={(event) => {
        if (event.currentTarget.open) onOpen?.();
      }}
    >
      <summary>Show last week&rsquo;s money, line by line</summary>
      <table>
        <caption className="sr-only">
          Last week&rsquo;s profit, line by line. Money coming in is positive and money going out is
          negative.
        </caption>
        <thead>
          <tr>
            <th scope="col">Line</th>
            <th scope="col" className="gu-money__num">
              Amount
            </th>
            <th scope="col" className="gu-money__num">
              Share of sales
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.label}</th>
              <td className="gu-money__num">{formatMoneyExact(r.amount)}</td>
              <td className="gu-money__num">{share(Math.abs(r.amount))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Profit</th>
            <td className="gu-money__num">{formatMoneyExact(profit, { signed: true })}</td>
            <td className="gu-money__num">
              {sales > 0 ? formatPercent(profit / sales, { signed: true }) : "n/a"}
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="type-small muted">
        This is profit for the week. It is not the same as cash: some money comes in or goes out in
        a different week from the sale or the bill.
      </p>
    </details>
  );
}
