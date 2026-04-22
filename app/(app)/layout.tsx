import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "./logout-button";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/trades", label: "Trades" },
  { href: "/wallets", label: "Wallets" },
  { href: "/kalshi", label: "Kalshi" },
  { href: "/analytics/calendar", label: "Calendar" },
  { href: "/analytics/top-trades", label: "Top trades" },
  { href: "/analytics/stats", label: "Stats" },
  { href: "/journal", label: "Journal" },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-zinc-950 lg:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-zinc-200 bg-white px-6 py-5 dark:border-zinc-800 dark:bg-zinc-900 lg:h-screen lg:w-60 lg:border-b-0 lg:border-r">
        <Link href="/" className="flex flex-col">
          <span className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            pmdocm
          </span>
          <span className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Prediction HQ
          </span>
        </Link>
        <nav className="mt-6 flex flex-row gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden pt-6 lg:block">
          <LogoutButton />
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-6xl px-6 py-8 lg:px-10 lg:py-10">
          {children}
        </div>
        <div className="px-6 pb-10 lg:hidden">
          <LogoutButton />
        </div>
      </main>
    </div>
  );
}
