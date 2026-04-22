import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  polymarketActivity,
  polymarketPositions,
  polymarketWallets,
} from "@/lib/db/schema";
import {
  asNumber,
  externalIdOf,
  getAllActivity,
  getPositions,
  parseTimestamp,
  type PolymarketActivityRow,
  type PolymarketPositionRow,
} from "./client";

export type SyncResult = {
  walletId: number;
  address: string;
  activityInserted: number;
  activitySkipped: number;
  positionsUpserted: number;
};

export async function syncWallet(walletId: number): Promise<SyncResult> {
  const wallet = await db
    .select()
    .from(polymarketWallets)
    .where(eq(polymarketWallets.id, walletId))
    .limit(1);

  if (wallet.length === 0) {
    throw new Error(`Wallet ${walletId} not found`);
  }

  const address = wallet[0].address;

  const [activityRows, positionRows] = await Promise.all([
    getAllActivity(address),
    getPositions(address).catch(() => [] as PolymarketPositionRow[]),
  ]);

  const activityInsert = activityRows
    .map((row) => activityRowToInsert(row, walletId))
    // Filter rows with no usable timestamp — can't analyze those anyway.
    .filter((r): r is NonNullable<typeof r> => r !== null);

  let inserted = 0;
  if (activityInsert.length > 0) {
    // Chunk to avoid huge params lists.
    for (const chunk of chunkArray(activityInsert, 200)) {
      const result = await db
        .insert(polymarketActivity)
        .values(chunk)
        .onConflictDoNothing({
          target: [
            polymarketActivity.walletId,
            polymarketActivity.externalId,
          ],
        })
        .returning({ id: polymarketActivity.id });
      inserted += result.length;
    }
  }

  let positionsUpserted = 0;
  if (positionRows.length > 0) {
    const positionInsert = positionRows
      .map((row) => positionRowToInsert(row, walletId))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    for (const row of positionInsert) {
      await db
        .insert(polymarketPositions)
        .values(row)
        .onConflictDoUpdate({
          target: [
            polymarketPositions.walletId,
            polymarketPositions.asset,
          ],
          set: {
            size: row.size,
            avgPrice: row.avgPrice,
            realizedPnl: row.realizedPnl,
            unrealizedPnl: row.unrealizedPnl,
            updatedAt: new Date(),
            raw: row.raw,
            marketTitle: row.marketTitle,
            outcome: row.outcome,
          },
        });
      positionsUpserted++;
    }
  }

  await db
    .update(polymarketWallets)
    .set({ lastSyncedAt: new Date() })
    .where(eq(polymarketWallets.id, walletId));

  return {
    walletId,
    address,
    activityInserted: inserted,
    activitySkipped: activityInsert.length - inserted,
    positionsUpserted,
  };
}

function activityRowToInsert(row: PolymarketActivityRow, walletId: number) {
  const timestamp = parseTimestamp(row.timestamp);
  if (Number.isNaN(timestamp.getTime())) return null;

  return {
    walletId,
    externalId: externalIdOf(row),
    type: row.type,
    side: row.side ?? null,
    conditionId: row.conditionId ?? null,
    asset: row.asset ?? null,
    marketTitle: row.title ?? null,
    outcome: row.outcome ?? null,
    size: toNumericString(row.size),
    price: toNumericString(row.price),
    usdSize: toNumericString(row.usdcSize),
    timestamp,
    txHash: row.transactionHash ?? null,
    raw: row as unknown as Record<string, unknown>,
  };
}

function positionRowToInsert(row: PolymarketPositionRow, walletId: number) {
  // Drop rows missing the keys we need to analyze. asset is the primary dedupe
  // key; conditionId is required by schema for cross-market joins.
  if (!row.asset || !row.conditionId) return null;
  const size = asNumber(row.size);
  if (size === null) return null;

  return {
    walletId,
    conditionId: row.conditionId,
    asset: row.asset,
    outcome: row.outcome ?? null,
    marketTitle: row.title ?? null,
    size: toNumericString(row.size) ?? "0",
    avgPrice: toNumericString(row.avgPrice),
    realizedPnl: toNumericString(row.realizedPnl) ?? toNumericString(row.cashPnl),
    unrealizedPnl: toNumericString(row.currentValue),
    raw: row as unknown as Record<string, unknown>,
  };
}

// Drizzle's `numeric` columns accept strings; we pass strings so arbitrary
// precision isn't mangled by JS float parsing.
function toNumericString(value: string | number | undefined): string | null {
  if (value === undefined || value === null) return null;
  const s = typeof value === "number" ? String(value) : value;
  if (s === "" || s === "null") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return s;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

// Convenience: sync all wallets in sequence (wallet count is tiny here).
export async function syncAllWallets(): Promise<SyncResult[]> {
  const wallets = await db
    .select({ id: polymarketWallets.id })
    .from(polymarketWallets);
  const out: SyncResult[] = [];
  for (const w of wallets) {
    out.push(await syncWallet(w.id));
  }
  return out;
}

// Low-level: total rows per wallet, for UI display.
export async function countActivityByWallet(): Promise<
  Record<number, number>
> {
  const rows = await db
    .select({
      walletId: polymarketActivity.walletId,
      count: sql<number>`count(*)::int`,
    })
    .from(polymarketActivity)
    .groupBy(polymarketActivity.walletId);
  const out: Record<number, number> = {};
  for (const r of rows) out[r.walletId] = r.count;
  return out;
}
