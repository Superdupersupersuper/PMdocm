import Link from "next/link";
import { listEntries } from "./actions";

export const dynamic = "force-dynamic";

function todayIso(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export default async function JournalIndexPage() {
  const entries = await listEntries();
  const today = todayIso();
  const hasToday = entries.some((e) => e.date === today);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Journal
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Daily planning + reflection
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Morning plan and evening reflection, one page per day. Plus a risk
            budget you can check against actuals later.
          </p>
        </div>
        <Link
          href={`/journal/${today}`}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-zinc-50 transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {hasToday ? "Open today" : "Start today"}
        </Link>
      </header>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No entries yet. Start today.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-2 font-medium">Date</th>
                <th className="px-5 py-2 font-medium">Morning</th>
                <th className="px-5 py-2 font-medium">Evening</th>
                <th className="px-5 py-2 font-medium">Risk</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {[...entries].reverse().map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-3 tabular-nums">{e.date}</td>
                  <td className="px-5 py-3 text-xs">
                    {e.hasMorning ? "✓" : <span className="text-zinc-400">—</span>}
                  </td>
                  <td className="px-5 py-3 text-xs">
                    {e.hasEvening ? "✓" : <span className="text-zinc-400">—</span>}
                  </td>
                  <td className="px-5 py-3 text-xs tabular-nums text-zinc-500">
                    {e.riskBudgetUsd
                      ? `$${e.riskBudgetUsd} budget`
                      : "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/journal/${e.date}`}
                      className="text-xs font-medium text-zinc-700 hover:underline dark:text-zinc-200"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
