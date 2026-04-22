import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { polymarketWallets } from "@/lib/db/schema";
import { countActivityByWallet } from "@/lib/polymarket/sync";
import { AddWalletForm } from "./add-wallet-form";
import { refreshWalletAction, removeWalletAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function WalletsPage() {
  const wallets = await db
    .select()
    .from(polymarketWallets)
    .orderBy(desc(polymarketWallets.createdAt));
  const counts = await countActivityByWallet();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Polymarket
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Wallets
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-500">
          Paste any Polymarket wallet address (0x…). We pull activity from the
          public Polymarket data API — no signing required, read-only.
        </p>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Add wallet
        </h2>
        <AddWalletForm />
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {wallets.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No wallets yet. Add one above.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {wallets.map((w) => (
              <div
                key={w.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {w.label ?? "Wallet"}
                  </p>
                  <p className="truncate font-mono text-xs text-zinc-500">
                    {w.address}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {counts[w.id] ?? 0} activity rows ·{" "}
                    {w.lastSyncedAt
                      ? `last sync ${relative(w.lastSyncedAt)}`
                      : "never synced"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <form action={refreshWalletAction}>
                    <input type="hidden" name="id" value={w.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Refresh
                    </button>
                  </form>
                  <form action={removeWalletAction}>
                    <input type="hidden" name="id" value={w.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Remove
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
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
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
