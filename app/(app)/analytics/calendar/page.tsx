import { loadTradeEvents } from "@/lib/analytics/feed";
import { computeDailyPnl, cumulativePnl } from "@/lib/analytics/pnl";
import { formatUsd } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

// Render the last ~14 weeks of daily PnL as a GitHub-style heatmap. Intensity
// scales with magnitude; hover tooltip shows the exact value.

const WEEKS = 14;

export default async function CalendarPage() {
  const events = await loadTradeEvents();
  const daily = computeDailyPnl(events);
  const equity = cumulativePnl(daily);

  const byDate = new Map(daily.map((d) => [d.date, d]));

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days: { date: string; display: Date }[] = [];
  for (let i = WEEKS * 7 - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, display: d });
  }

  const values = daily.map((d) => Math.abs(d.pnl));
  const max = values.length > 0 ? Math.max(...values) : 0;

  // Pad to a whole week grid starting from the weekday of `days[0]`.
  const firstDow = days[0].display.getUTCDay();
  const padded = [
    ...Array.from({ length: firstDow }, (): null => null),
    ...days,
  ];
  const weeks: (typeof padded)[] = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }

  const totalPnl = daily.reduce((s, d) => s + d.pnl, 0);
  const tradedDays = daily.filter((d) => d.pnl !== 0).length;
  const upDays = daily.filter((d) => d.pnl > 0).length;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Analytics
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Calendar
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-500">
          Daily realized PnL across Polymarket + Kalshi. Greener = bigger win
          day, redder = bigger loss day. Last {WEEKS} weeks.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total realized" value={formatUsd(totalPnl, { signed: true })} />
        <StatCard label="Traded days" value={`${tradedDays}`} />
        <StatCard
          label="Up days"
          value={tradedDays > 0 ? `${upDays} / ${tradedDays}` : "—"}
        />
      </section>

      <section className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex gap-1.5">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1.5">
              {week.map((day, di) => {
                if (!day) {
                  return <div key={di} className="h-4 w-4" />;
                }
                const entry = byDate.get(day.date);
                const pnl = entry?.pnl ?? 0;
                const intensity = max > 0 ? Math.min(1, Math.abs(pnl) / max) : 0;
                const bg =
                  pnl === 0
                    ? "bg-zinc-100 dark:bg-zinc-800"
                    : pnl > 0
                      ? greenClass(intensity)
                      : redClass(intensity);
                return (
                  <div
                    key={di}
                    title={`${day.date}: ${formatUsd(pnl, { signed: true })}${
                      entry ? ` · ${entry.closedTrades} closed` : ""
                    }`}
                    className={`h-4 w-4 rounded-sm ${bg}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <span>Loss</span>
          <span className="h-3 w-3 rounded-sm bg-red-400" />
          <span className="h-3 w-3 rounded-sm bg-red-200" />
          <span className="h-3 w-3 rounded-sm bg-zinc-200 dark:bg-zinc-700" />
          <span className="h-3 w-3 rounded-sm bg-emerald-200" />
          <span className="h-3 w-3 rounded-sm bg-emerald-400" />
          <span>Win</span>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Equity curve
        </h2>
        <EquitySparkline data={equity} />
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        {value}
      </p>
    </div>
  );
}

function greenClass(i: number): string {
  if (i > 0.75) return "bg-emerald-500";
  if (i > 0.5) return "bg-emerald-400";
  if (i > 0.25) return "bg-emerald-300";
  return "bg-emerald-200";
}

function redClass(i: number): string {
  if (i > 0.75) return "bg-red-500";
  if (i > 0.5) return "bg-red-400";
  if (i > 0.25) return "bg-red-300";
  return "bg-red-200";
}

function EquitySparkline({
  data,
}: {
  data: { date: string; equity: number }[];
}) {
  if (data.length === 0) {
    return (
      <p className="mt-4 text-sm text-zinc-500">
        No realized trades yet — refresh a wallet or upload a CSV.
      </p>
    );
  }
  const width = 800;
  const height = 160;
  const min = Math.min(0, ...data.map((d) => d.equity));
  const max = Math.max(0, ...data.map((d) => d.equity));
  const range = max - min || 1;
  const step = data.length > 1 ? width / (data.length - 1) : width;
  const points = data
    .map((d, i) => `${i * step},${height - ((d.equity - min) / range) * height}`)
    .join(" ");
  const zeroY = height - ((0 - min) / range) * height;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="mt-4 h-40 w-full"
    >
      <line
        x1={0}
        y1={zeroY}
        x2={width}
        y2={zeroY}
        strokeDasharray="4 4"
        className="stroke-zinc-300 dark:stroke-zinc-700"
        strokeWidth={1}
      />
      <polyline
        fill="none"
        points={points}
        className="stroke-zinc-950 dark:stroke-zinc-50"
        strokeWidth={2}
      />
    </svg>
  );
}
