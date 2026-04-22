import { and, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  kalshiFills,
  polymarketActivity,
  polymarketWallets,
} from "@/lib/db/schema";

export type Venue = "polymarket" | "kalshi";

// A single normalized trade event across both venues. This is the common
// currency for every analytics module below.
export type TradeEvent = {
  venue: Venue;
  // Stable key for FIFO lot matching: same key = same position.
  bucket: string;
  // Human-friendly labels for display.
  marketLabel: string;
  outcomeLabel: string | null;
  // buy = opening / adding; sell = closing / reducing.
  direction: "buy" | "sell";
  // Number of contracts/shares.
  size: number;
  // Price per contract/share, in dollars (0 to 1 for Polymarket, 0 to 1 for
  // Kalshi after /100 normalization in the parser).
  price: number;
  fees: number;
  // Per-event realized PnL if the source provides one (Kalshi does).
  // Left null for Polymarket — we derive it via FIFO matching.
  reportedRealizedPnl: number | null;
  timestamp: Date;
  externalId: string;
};

export type FeedFilter = {
  from?: Date;
  to?: Date;
  venue?: Venue;
};

export async function loadTradeEvents(
  filter: FeedFilter = {},
): Promise<TradeEvent[]> {
  const events: TradeEvent[] = [];

  if (filter.venue !== "kalshi") {
    events.push(...(await loadPolymarketTrades(filter)));
  }
  if (filter.venue !== "polymarket") {
    events.push(...(await loadKalshiTrades(filter)));
  }

  events.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  return events;
}

async function loadPolymarketTrades(filter: FeedFilter): Promise<TradeEvent[]> {
  const conditions = [eq(polymarketActivity.type, "TRADE")];
  if (filter.from) conditions.push(gte(polymarketActivity.timestamp, filter.from));
  if (filter.to) conditions.push(lte(polymarketActivity.timestamp, filter.to));

  const rows = await db
    .select({
      id: polymarketActivity.id,
      walletId: polymarketActivity.walletId,
      side: polymarketActivity.side,
      size: polymarketActivity.size,
      price: polymarketActivity.price,
      usdSize: polymarketActivity.usdSize,
      conditionId: polymarketActivity.conditionId,
      asset: polymarketActivity.asset,
      marketTitle: polymarketActivity.marketTitle,
      outcome: polymarketActivity.outcome,
      timestamp: polymarketActivity.timestamp,
      externalId: polymarketActivity.externalId,
      walletLabel: polymarketWallets.label,
      walletAddress: polymarketWallets.address,
    })
    .from(polymarketActivity)
    .innerJoin(
      polymarketWallets,
      eq(polymarketActivity.walletId, polymarketWallets.id),
    )
    .where(and(...conditions))
    .orderBy(desc(polymarketActivity.timestamp));

  return rows.flatMap((r): TradeEvent[] => {
    if (!r.side || !r.size || !r.price) return [];
    const size = Number(r.size);
    const price = Number(r.price);
    if (!Number.isFinite(size) || !Number.isFinite(price) || size <= 0) {
      return [];
    }
    const direction: "buy" | "sell" = r.side === "BUY" ? "buy" : "sell";
    // Key by asset so YES and NO shares of a market are separate positions.
    const bucket = `polymarket:${r.asset ?? r.conditionId ?? "unknown"}`;
    const marketLabel =
      r.marketTitle ??
      (r.conditionId ? `Market ${r.conditionId.slice(0, 10)}…` : "Unknown");
    return [
      {
        venue: "polymarket",
        bucket,
        marketLabel,
        outcomeLabel: r.outcome ?? null,
        direction,
        size,
        price,
        fees: 0,
        reportedRealizedPnl: null,
        timestamp: r.timestamp,
        externalId: r.externalId,
      },
    ];
  });
}

async function loadKalshiTrades(filter: FeedFilter): Promise<TradeEvent[]> {
  const conditions = [] as ReturnType<typeof eq>[];
  if (filter.from) conditions.push(gte(kalshiFills.timestamp, filter.from));
  if (filter.to) conditions.push(lte(kalshiFills.timestamp, filter.to));

  const rows = await db
    .select()
    .from(kalshiFills)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(kalshiFills.timestamp));

  return rows.map((r): TradeEvent => {
    const size = r.count;
    const price = Number(r.price);
    const fees = r.fees ? Number(r.fees) : 0;
    const pnl = r.realizedPnl ? Number(r.realizedPnl) : null;
    // YES and NO contracts on the same ticker are separate positions.
    const bucket = `kalshi:${r.ticker}:${r.side}`;
    return {
      venue: "kalshi",
      bucket,
      marketLabel: r.ticker,
      outcomeLabel: r.side.toUpperCase(),
      // `action` was validated at parse time; DB column is plain text so cast.
      direction: r.action as "buy" | "sell",
      size,
      price,
      fees,
      reportedRealizedPnl: Number.isFinite(pnl) ? pnl : null,
      timestamp: r.timestamp,
      externalId: r.fillId,
    };
  });
}
