import { loadTradeEvents } from "@/lib/analytics/feed";
import { matchLots } from "@/lib/analytics/lot-matching";
import { formatHold, formatUsd } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

export default async function TopTradesPage() {
  const events = await loadTradeEvents();
  const { closed } = matchLots(events);

  const best = [...closed]
    .sort((a, b) => b.realizedPnl - a.realizedPnl)
    .slice(0, 20);
  const worst = [...closed]
    .sort((a, b) => a.realizedPnl - b.realizedPnl)
    .slice(0, 20);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Analytics
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Top trades
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-500">
          Closed trades ranked by realized PnL. FIFO-matched per market +
          outcome across both venues.
        </p>
      </header>

      <TradeSection title="Most profitable" rows={best} positive />
      <TradeSection title="Worst drawdowns" rows={worst} positive={false} />
    </div>
  );
}

function TradeSection({
  title,
  rows,
  positive,
}: {
  title: string;
  rows: ReturnType<typeof matchLots>["closed"];
  positive: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <header className="border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          {title}
        </h2>
      </header>
      {rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-zinc-500">
          No closed round trips yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-2 font-medium">Market</th>
                <th className="px-4 py-2 font-medium">Outcome</th>
                <th className="px-4 py-2 font-medium">Venue</th>
                <th className="px-4 py-2 text-right font-medium">Size</th>
                <th className="px-4 py-2 text-right font-medium">Entry</th>
                <th className="px-4 py-2 text-right font-medium">Exit</th>
                <th className="px-4 py-2 text-right font-medium">Hold</th>
                <th className="px-4 py-2 text-right font-medium">PnL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {rows.map((t, i) => (
                <tr key={`${t.bucket}-${i}`}>
                  <td className="px-4 py-2 max-w-xs truncate text-zinc-800 dark:text-zinc-100">
                    {t.marketLabel}
                  </td>
                  <td className="px-4 py-2 text-xs text-zinc-500">
                    {t.outcomeLabel ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-xs uppercase tracking-wide text-zinc-500">
                    {t.venue}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {t.size.toLocaleString(undefined, {
                      maximumFractionDigits: 4,
                    })}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {t.avgEntryPrice.toFixed(4)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {t.avgExitPrice.toFixed(4)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-zinc-500">
                    {formatHold(t.holdMillis)}
                  </td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums font-semibold ${
                      (positive ? t.realizedPnl > 0 : t.realizedPnl < 0)
                        ? positive
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                        : "text-zinc-500"
                    }`}
                  >
                    {formatUsd(t.realizedPnl, { signed: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
