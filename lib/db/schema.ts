import {
  bigserial,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------- Polymarket ----------

export const polymarketWallets = pgTable(
  "polymarket_wallets",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    address: text().notNull(),
    label: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastSyncedAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex("polymarket_wallets_address_key").on(t.address)],
);

// One row per activity event from data-api.polymarket.com/activity.
// Covers TRADE, SPLIT, MERGE, REDEEM, REWARD, CONVERSION.
export const polymarketActivity = pgTable(
  "polymarket_activity",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    walletId: bigserial({ mode: "number" }).notNull(),
    // A unique key within a wallet so re-fetching is idempotent.
    // Polymarket exposes `transactionHash` + asset-level fields; we store the
    // composite key the Data API uses for deduping in `externalId`.
    externalId: text().notNull(),
    type: text().notNull(), // TRADE | SPLIT | MERGE | REDEEM | REWARD | CONVERSION
    side: text(), // BUY | SELL (null for non-trade types)
    conditionId: text(),
    asset: text(),
    marketTitle: text(),
    outcome: text(), // YES / NO / named outcome
    size: numeric({ precision: 38, scale: 18 }),
    price: numeric({ precision: 18, scale: 6 }),
    usdSize: numeric({ precision: 24, scale: 6 }),
    timestamp: timestamp({ withTimezone: true }).notNull(),
    txHash: text(),
    raw: jsonb().notNull(),
  },
  (t) => [
    uniqueIndex("polymarket_activity_wallet_external_key").on(
      t.walletId,
      t.externalId,
    ),
    index("polymarket_activity_wallet_ts_idx").on(t.walletId, t.timestamp),
    index("polymarket_activity_condition_idx").on(t.conditionId),
  ],
);

export const polymarketPositions = pgTable(
  "polymarket_positions",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    walletId: bigserial({ mode: "number" }).notNull(),
    conditionId: text().notNull(),
    asset: text().notNull(),
    outcome: text(),
    marketTitle: text(),
    size: numeric({ precision: 38, scale: 18 }).notNull(),
    avgPrice: numeric({ precision: 18, scale: 6 }),
    realizedPnl: numeric({ precision: 24, scale: 6 }),
    unrealizedPnl: numeric({ precision: 24, scale: 6 }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    raw: jsonb(),
  },
  (t) => [
    uniqueIndex("polymarket_positions_wallet_asset_key").on(
      t.walletId,
      t.asset,
    ),
  ],
);

// ---------- Kalshi ----------

export const kalshiCsvUploads = pgTable("kalshi_csv_uploads", {
  id: bigserial({ mode: "number" }).primaryKey(),
  filename: text().notNull(),
  uploadedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  rowCount: integer().notNull().default(0),
  // sha256 of the CSV contents, so a user re-uploading the same file is a no-op.
  contentHash: text().notNull(),
});

// Normalized fills. Deduped by fill_id so re-uploading a superset CSV is safe.
export const kalshiFills = pgTable(
  "kalshi_fills",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    uploadId: bigserial({ mode: "number" }).notNull(),
    fillId: text().notNull(),
    tradeId: text(),
    orderId: text(),
    ticker: text().notNull(),
    side: text().notNull(), // yes | no
    action: text().notNull(), // buy | sell
    count: integer().notNull(),
    price: numeric({ precision: 10, scale: 4 }).notNull(), // Kalshi prices are cents (0-100)
    fees: numeric({ precision: 12, scale: 4 }),
    realizedPnl: numeric({ precision: 16, scale: 4 }),
    timestamp: timestamp({ withTimezone: true }).notNull(),
    raw: jsonb().notNull(),
  },
  (t) => [
    uniqueIndex("kalshi_fills_fill_id_key").on(t.fillId),
    index("kalshi_fills_ticker_ts_idx").on(t.ticker, t.timestamp),
    index("kalshi_fills_ts_idx").on(t.timestamp),
  ],
);

// ---------- Journal ----------

// One row per calendar date. Two rich-text blobs (morning plan, evening
// reflection) stored as Tiptap/ProseMirror JSON. Structured fields at the top
// so analytics can overlay plan vs. actual without parsing prose.
export const journalEntries = pgTable(
  "journal_entries",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    date: date().notNull(),
    morningDoc: jsonb(),
    eveningDoc: jsonb(),
    riskBudgetUsd: numeric({ precision: 14, scale: 2 }),
    riskUsedUsd: numeric({ precision: 14, scale: 2 }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("journal_entries_date_key").on(t.date)],
);

// Types inferred from the schema — use these instead of redefining manually.
export type PolymarketWallet = typeof polymarketWallets.$inferSelect;
export type NewPolymarketWallet = typeof polymarketWallets.$inferInsert;
export type PolymarketActivity = typeof polymarketActivity.$inferSelect;
export type NewPolymarketActivity = typeof polymarketActivity.$inferInsert;
export type PolymarketPosition = typeof polymarketPositions.$inferSelect;
export type NewPolymarketPosition = typeof polymarketPositions.$inferInsert;
export type KalshiCsvUpload = typeof kalshiCsvUploads.$inferSelect;
export type NewKalshiCsvUpload = typeof kalshiCsvUploads.$inferInsert;
export type KalshiFill = typeof kalshiFills.$inferSelect;
export type NewKalshiFill = typeof kalshiFills.$inferInsert;
export type JournalEntry = typeof journalEntries.$inferSelect;
export type NewJournalEntry = typeof journalEntries.$inferInsert;
