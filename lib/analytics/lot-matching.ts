import type { TradeEvent, Venue } from "./feed";

export type ClosedTrade = {
  venue: Venue;
  bucket: string;
  marketLabel: string;
  outcomeLabel: string | null;
  size: number;
  avgEntryPrice: number;
  avgExitPrice: number;
  entryTime: Date;
  exitTime: Date;
  holdMillis: number;
  realizedPnl: number;
  fees: number;
};

type OpenLot = {
  size: number;
  price: number;
  time: Date;
  fees: number;
};

// FIFO lot matching per bucket. Buys open lots; sells close them in the order
// they were opened. Returns one ClosedTrade per round-trip slice.
//
// This is intentionally simple: it treats every "buy" as opening long and
// every "sell" as closing. If a sell exceeds open size we ignore the excess
// (could represent short selling on Kalshi, which we don't model for now).
export function matchLots(events: TradeEvent[]): {
  closed: ClosedTrade[];
  unmatchedEvents: TradeEvent[];
} {
  const byBucket = new Map<string, TradeEvent[]>();
  for (const e of events) {
    const list = byBucket.get(e.bucket);
    if (list) list.push(e);
    else byBucket.set(e.bucket, [e]);
  }

  const closed: ClosedTrade[] = [];
  const unmatched: TradeEvent[] = [];

  for (const [bucket, list] of byBucket) {
    list.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const openLots: OpenLot[] = [];
    let bucketMeta: { marketLabel: string; outcomeLabel: string | null; venue: Venue } | null = null;

    for (const ev of list) {
      if (!bucketMeta) {
        bucketMeta = {
          marketLabel: ev.marketLabel,
          outcomeLabel: ev.outcomeLabel,
          venue: ev.venue,
        };
      }

      if (ev.direction === "buy") {
        openLots.push({
          size: ev.size,
          price: ev.price,
          time: ev.timestamp,
          fees: ev.fees,
        });
        continue;
      }

      let remaining = ev.size;
      const matched: { lot: OpenLot; size: number }[] = [];
      while (remaining > 0 && openLots.length > 0) {
        const lot = openLots[0];
        const take = Math.min(remaining, lot.size);
        matched.push({ lot, size: take });
        lot.size -= take;
        remaining -= take;
        if (lot.size <= 0) openLots.shift();
      }

      if (matched.length === 0) {
        unmatched.push(ev);
        continue;
      }

      const totalSize = matched.reduce((s, m) => s + m.size, 0);
      const weightedEntry =
        matched.reduce((s, m) => s + m.size * m.lot.price, 0) / totalSize;
      const entryFees = matched.reduce(
        (s, m) => s + (m.size / m.lot.size || 0) * m.lot.fees,
        0,
      );
      const exitFees = (totalSize / ev.size) * ev.fees;
      // Sell prices are per-unit proceeds; buy prices are per-unit cost.
      const grossPnl = (ev.price - weightedEntry) * totalSize;
      const pnl = grossPnl - entryFees - exitFees;
      const entryTime = matched[0].lot.time;

      closed.push({
        venue: bucketMeta!.venue,
        bucket,
        marketLabel: bucketMeta!.marketLabel,
        outcomeLabel: bucketMeta!.outcomeLabel,
        size: totalSize,
        avgEntryPrice: weightedEntry,
        avgExitPrice: ev.price,
        entryTime,
        exitTime: ev.timestamp,
        holdMillis: ev.timestamp.getTime() - entryTime.getTime(),
        realizedPnl: pnl,
        fees: entryFees + exitFees,
      });

      if (remaining > 0) {
        // Over-sell beyond open size: ignored for now.
        unmatched.push({ ...ev, size: remaining });
      }
    }
  }

  return { closed, unmatchedEvents: unmatched };
}
