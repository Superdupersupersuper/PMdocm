import { LogoutButton } from "./logout-button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-zinc-50 p-8 dark:bg-zinc-950">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-10 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              pmdocm
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Prediction markets HQ
            </h1>
          </div>
          <LogoutButton />
        </div>
        <p className="mt-4 text-zinc-600 dark:text-zinc-400">
          You&apos;re signed in. Next up: Polymarket wallet connector, Kalshi
          CSV upload, analytics, and the journal.
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 text-sm">
          <li className="rounded-lg border border-dashed border-zinc-300 p-3 text-zinc-500 dark:border-zinc-700">
            Wallets (step 3 — coming)
          </li>
          <li className="rounded-lg border border-dashed border-zinc-300 p-3 text-zinc-500 dark:border-zinc-700">
            Kalshi uploads (step 4 — coming)
          </li>
          <li className="rounded-lg border border-dashed border-zinc-300 p-3 text-zinc-500 dark:border-zinc-700">
            Analytics + Journal (steps 5 – 7 — coming)
          </li>
        </ul>
      </div>
    </main>
  );
}
