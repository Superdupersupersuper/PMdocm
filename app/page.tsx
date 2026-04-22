export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-zinc-50 p-8 dark:bg-zinc-950">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-10 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          pmdocm
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Prediction markets HQ
        </h1>
        <p className="mt-4 text-zinc-600 dark:text-zinc-400">
          Personal trading dashboard for Polymarket + Kalshi. Analytics,
          planning, and reflection in one place.
        </p>
        <p className="mt-6 text-sm text-zinc-500">
          Scaffold online. Features ship next.
        </p>
      </div>
    </main>
  );
}
