import Link from "next/link";
import { desc, gte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  journalEntries,
  polymarketPositions,
  polymarketWallets,
} from "@/lib/db/schema";
import { loadTradeEvents } from "@/lib/analytics/feed";
import { computeDailyPnl, isoDate } from "@/lib/analytics/pnl";
import { formatUsd } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const today = isoDate(new Date());
  // eslint-disable-next-line react-hooks/purity -- server component runs once per request
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  // eslint-disable-next-line react-hooks/purity -- server component runs once per request
  const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

  const [events, wallets, positions, journalToday] = await Promise.all([
    loadTradeEvents({ from: fortyFiveDaysAgo }),
    db
      .select({ lastSyncedAt: polymarketWallets.lastSyncedAt })
      .from(polymarketWallets)
      .orderBy(desc(polymarketWallets.lastSyncedAt)),
    db
      .select({ id: polymarketPositions.id })
      .from(polymarketPositions)
      .where(gte(polymarketPositions.updatedAt, weekAgo)),
    db
      .select({ date: journalEntries.date })
      .from(journalEntries)
      .where(gte(journalEntries.date, today))
      .limit(1),
  ]);

  const daily = computeDailyPnl(events);
  const todayPnl = daily.find((d) => d.date === today)?.pnl ?? 0;
  const weekPnl = daily
    .filter((d) => d.date >= isoDate(weekAgo))
    .reduce((s, d) => s + d.pnl, 0);

  const lastSync = wallets[0]?.lastSyncedAt ?? null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Dashboard
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Today
        </h1>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Today's PnL"
          value={formatUsd(todayPnl, { signed: true })}
          tone={todayPnl === 0 ? "neutral" : todayPnl > 0 ? "up" : "down"}
        />
        <StatCard
          label="7-day PnL"
          value={formatUsd(weekPnl, { signed: true })}
          tone={weekPnl === 0 ? "neutral" : weekPnl > 0 ? "up" : "down"}
        />
        <StatCard
          label="Open positions"
          value={`${positions.length}`}
          hint="Polymarket (live)"
        />
        <StatCard
          label="Last sync"
          value={lastSync ? relative(lastSync) : "Never"}
          hint={lastSync ? "Polymarket" : "Add a wallet"}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <QuickLink
          href="/wallets"
          title="Add a Polymarket wallet"
          body="Paste a wallet address to pull trade history and positions."
        />
        <QuickLink
          href="/kalshi"
          title="Upload Kalshi activity"
          body="Drop the CSV Kalshi gives you. Re-uploading later is safe."
        />
        <QuickLink
          href={journalToday.length > 0 ? `/journal/${today}` : `/journal/${today}`}
          title={
            journalToday.length > 0 ? "Continue today's journal" : "Write today's plan"
          }
          body="Morning plan, risk budget, evening reflection."
        />
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "up" | "down" | "neutral";
}) {
  const toneClass =
    tone === "up"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "down"
        ? "text-red-600 dark:text-red-400"
        : "text-zinc-950 dark:text-zinc-50";
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-2 text-2xl font-semibold tracking-tight ${toneClass}`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function QuickLink({
  href,
  title,
  body,
}: {
  href: string;
  title: string;
  body: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
    >
      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
        {title}
      </p>
      <p className="mt-1 text-sm text-zinc-500">{body}</p>
      <p className="mt-3 text-xs font-medium text-zinc-500 transition group-hover:text-zinc-950 dark:group-hover:text-zinc-50">
        Open →
      </p>
    </Link>
  );
}

function relative(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return "just now";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
