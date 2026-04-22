import { notFound } from "next/navigation";
import { getEntry, updateRiskAction } from "../actions";
import { JournalEditor } from "../journal-editor";

export const dynamic = "force-dynamic";

type Json = Record<string, unknown>;

export default async function JournalDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  const entry = await getEntry(date);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Journal
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          {formatHeader(date)}
        </h1>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Risk
        </h2>
        <form
          action={updateRiskAction}
          className="mt-3 flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="date" value={date} />
          <label className="flex flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Risk budget ($)
            <input
              type="text"
              name="riskBudgetUsd"
              defaultValue={entry?.riskBudgetUsd ?? ""}
              placeholder="500"
              className="mt-1 w-40 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          <label className="flex flex-col text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Risk used ($)
            <input
              type="text"
              name="riskUsedUsd"
              defaultValue={entry?.riskUsedUsd ?? ""}
              placeholder="220"
              className="mt-1 w-40 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Save risk
          </button>
        </form>
      </section>

      <JournalEditor
        date={date}
        section="morning"
        initialDoc={(entry?.morningDoc as Json | null) ?? null}
        placeholder="What am I watching today? Thesis. Entries. Invalidations. Risk budget. Mental state."
      />
      <JournalEditor
        date={date}
        section="evening"
        initialDoc={(entry?.eveningDoc as Json | null) ?? null}
        placeholder="Did I follow the plan? What worked? What didn't? What will I do differently tomorrow?"
      />
    </div>
  );
}

function formatHeader(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
