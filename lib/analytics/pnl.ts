import type { TradeEvent } from "./feed";
import { matchLots } from "./lot-matching";

// Daily realized PnL, combining:
//  - Kalshi per-fill reported PnL where available (authoritative from Kalshi)
//  - Polymarket + any Kalshi fills without reported PnL via FIFO lot matching
//
// Date key is `YYYY-MM-DD` in UTC. We attribute PnL to the closing event's date.
export type DailyPnl = {
  date: string; // YYYY-MM-DD (UTC)
  pnl: number;
  closedTrades: number;
};

export function computeDailyPnl(events: TradeEvent[]): DailyPnl[] {
  const map = new Map<string, DailyPnl>();

  // 1. Kalshi rows that already report realized PnL — trust the venue.
  const kalshiReported = events.filter(
    (e) => e.venue === "kalshi" && e.reportedRealizedPnl !== null,
  );
  for (const e of kalshiReported) {
    if (e.reportedRealizedPnl === 0) continue;
    const key = isoDate(e.timestamp);
    const bucket = getOrInit(map, key);
    bucket.pnl += e.reportedRealizedPnl!;
    // Don't count these toward closedTrades — we'd double-count with matching.
  }

  // 2. Everything else: FIFO-match and attribute pnl to exit date.
  const needsMatching = events.filter(
    (e) => e.venue === "polymarket" || e.reportedRealizedPnl === null,
  );
  const { closed } = matchLots(needsMatching);
  for (const c of closed) {
    const key = isoDate(c.exitTime);
    const bucket = getOrInit(map, key);
    bucket.pnl += c.realizedPnl;
    bucket.closedTrades += 1;
  }

  return Array.from(map.values()).sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}

export function cumulativePnl(daily: DailyPnl[]): { date: string; equity: number }[] {
  let eq = 0;
  return daily.map((d) => {
    eq += d.pnl;
    return { date: d.date, equity: eq };
  });
}

function getOrInit(map: Map<string, DailyPnl>, date: string): DailyPnl {
  let row = map.get(date);
  if (!row) {
    row = { date, pnl: 0, closedTrades: 0 };
    map.set(date, row);
  }
  return row;
}

export function isoDate(d: Date): string {
  const yyyy = d.getUTCFullYear().toString().padStart(4, "0");
  const mm = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const dd = d.getUTCDate().toString().padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
