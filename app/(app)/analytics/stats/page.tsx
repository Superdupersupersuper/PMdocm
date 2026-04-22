import { loadTradeEvents } from "@/lib/analytics/feed";
import { matchLots } from "@/lib/analytics/lot-matching";
import { computeDailyPnl } from "@/lib/analytics/pnl";
import { computeStats, formatHold, formatUsd } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
  const events = await loadTradeEvents();
  const { closed } = matchLots(events);
  const daily = computeDailyPnl(events);
  const stats = computeStats(closed, daily);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Analytics
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Stats
        </h1>
      </header>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Stat label="Closed trades" value={`${stats.totalClosedTrades}`} />
        <Stat
          label="Win rate"
          value={`${(stats.winRate * 100).toFixed(1)}%`}
        />
        <Stat label="Avg win" value={formatUsd(stats.avgWin)} />
        <Stat label="Avg loss" value={formatUsd(stats.avgLoss)} />
        <Stat
          label="Expectancy / trade"
          value={formatUsd(stats.expectancy, { signed: true })}
        />
        <Stat
          label="Avg hold"
          value={formatHold(stats.avgHoldMillis)}
        />
        <Stat
          label="Total realized"
          value={formatUsd(stats.totalRealizedPnl, { signed: true })}
        />
        <Stat
          label="Sharpe (daily)"
          value={
            stats.sharpeDaily === null
              ? "—"
              : stats.sharpeDaily.toFixed(2)
          }
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailCard title="Best trade" trade={stats.bestTrade} positive />
        <DetailCard title="Worst trade" trade={stats.worstTrade} positive={false} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        {value}
      </p>
    </div>
  );
}

function DetailCard({
  title,
  trade,
  positive,
}: {
  title: string;
  trade: ReturnType<typeof matchLots>["closed"][number] | null;
  positive: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {title}
      </p>
      {!trade ? (
        <p className="mt-3 text-sm text-zinc-500">No trades yet.</p>
      ) : (
        <>
          <p className="mt-2 truncate text-base font-semibold text-zinc-950 dark:text-zinc-50">
            {trade.marketLabel}
          </p>
          <p className="text-xs text-zinc-500">
            {trade.venue} · {trade.outcomeLabel ?? "—"}
          </p>
          <p
            className={`mt-3 text-2xl font-semibold tracking-tight ${
              positive
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {formatUsd(trade.realizedPnl, { signed: true })}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {trade.size} @ {trade.avgEntryPrice.toFixed(4)} →{" "}
            {trade.avgExitPrice.toFixed(4)} ·{" "}
            {formatHold(trade.holdMillis)} hold
          </p>
        </>
      )}
    </div>
  );
}
