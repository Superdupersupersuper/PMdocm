import { loadTradeEvents, type Venue } from "@/lib/analytics/feed";
import { formatUsd } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

type Search = { venue?: string; from?: string; to?: string; q?: string };

export default async function TradesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const venue = params.venue === "polymarket" || params.venue === "kalshi"
    ? (params.venue as Venue)
    : undefined;
  const from = params.from ? new Date(params.from) : undefined;
  const to = params.to ? new Date(params.to) : undefined;
  const q = params.q?.trim().toLowerCase() ?? "";

  const events = await loadTradeEvents({ venue, from, to });
  const filtered = q
    ? events.filter((e) => e.marketLabel.toLowerCase().includes(q))
    : events;

  // Most recent first for display.
  const display = [...filtered].reverse().slice(0, 500);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Unified
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Trades
        </h1>
      </header>

      <form className="flex flex-wrap gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <label className="flex flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
          Venue
          <select
            name="venue"
            defaultValue={venue ?? ""}
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="">All</option>
            <option value="polymarket">Polymarket</option>
            <option value="kalshi">Kalshi</option>
          </select>
        </label>
        <label className="flex flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
          From
          <input
            type="date"
            name="from"
            defaultValue={params.from ?? ""}
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
          To
          <input
            type="date"
            name="to"
            defaultValue={params.to ?? ""}
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-1 flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
          Search market
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Biden, Trump, SPX…"
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-zinc-50 transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Apply
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {display.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No trades match. Add a wallet, upload a Kalshi CSV, or widen the
            filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
                <tr>
                  <th className="px-4 py-2 font-medium">Time</th>
                  <th className="px-4 py-2 font-medium">Venue</th>
                  <th className="px-4 py-2 font-medium">Market</th>
                  <th className="px-4 py-2 font-medium">Side</th>
                  <th className="px-4 py-2 font-medium">Dir</th>
                  <th className="px-4 py-2 text-right font-medium">Size</th>
                  <th className="px-4 py-2 text-right font-medium">Price</th>
                  <th className="px-4 py-2 text-right font-medium">Notional</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {display.map((e) => (
                  <tr key={`${e.venue}-${e.externalId}`}>
                    <td className="px-4 py-2 text-xs text-zinc-500">
                      {e.timestamp.toLocaleString()}
                    </td>
                    <td className="px-4 py-2">
                      <VenueBadge venue={e.venue} />
                    </td>
                    <td className="px-4 py-2 max-w-sm truncate text-zinc-800 dark:text-zinc-100">
                      {e.marketLabel}
                    </td>
                    <td className="px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      {e.outcomeLabel ?? "—"}
                    </td>
                    <td
                      className={`px-4 py-2 text-xs font-semibold ${
                        e.direction === "buy"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {e.direction.toUpperCase()}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-800 dark:text-zinc-100">
                      {e.size.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-800 dark:text-zinc-100">
                      {e.price.toFixed(4)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-800 dark:text-zinc-100">
                      {formatUsd(e.size * e.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > display.length && (
          <div className="border-t border-zinc-200 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800">
            Showing most recent {display.length} of {filtered.length} matching.
          </div>
        )}
      </section>
    </div>
  );
}

function VenueBadge({ venue }: { venue: Venue }) {
  const styles =
    venue === "polymarket"
      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
      : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${styles}`}
    >
      {venue === "polymarket" ? "Polymarket" : "Kalshi"}
    </span>
  );
}
