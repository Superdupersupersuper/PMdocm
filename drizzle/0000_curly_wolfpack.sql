CREATE TABLE "journal_entries" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"morning_doc" jsonb,
	"evening_doc" jsonb,
	"risk_budget_usd" numeric(14, 2),
	"risk_used_usd" numeric(14, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kalshi_csv_uploads" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"content_hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kalshi_fills" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"upload_id" bigserial NOT NULL,
	"fill_id" text NOT NULL,
	"trade_id" text,
	"order_id" text,
	"ticker" text NOT NULL,
	"side" text NOT NULL,
	"action" text NOT NULL,
	"count" integer NOT NULL,
	"price" numeric(10, 4) NOT NULL,
	"fees" numeric(12, 4),
	"realized_pnl" numeric(16, 4),
	"timestamp" timestamp with time zone NOT NULL,
	"raw" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "polymarket_activity" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"wallet_id" bigserial NOT NULL,
	"external_id" text NOT NULL,
	"type" text NOT NULL,
	"side" text,
	"condition_id" text,
	"asset" text,
	"market_title" text,
	"outcome" text,
	"size" numeric(38, 18),
	"price" numeric(18, 6),
	"usd_size" numeric(24, 6),
	"timestamp" timestamp with time zone NOT NULL,
	"tx_hash" text,
	"raw" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "polymarket_positions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"wallet_id" bigserial NOT NULL,
	"condition_id" text NOT NULL,
	"asset" text NOT NULL,
	"outcome" text,
	"market_title" text,
	"size" numeric(38, 18) NOT NULL,
	"avg_price" numeric(18, 6),
	"realized_pnl" numeric(24, 6),
	"unrealized_pnl" numeric(24, 6),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"raw" jsonb
);
--> statement-breakpoint
CREATE TABLE "polymarket_wallets" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_synced_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_date_key" ON "journal_entries" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "kalshi_fills_fill_id_key" ON "kalshi_fills" USING btree ("fill_id");--> statement-breakpoint
CREATE INDEX "kalshi_fills_ticker_ts_idx" ON "kalshi_fills" USING btree ("ticker","timestamp");--> statement-breakpoint
CREATE INDEX "kalshi_fills_ts_idx" ON "kalshi_fills" USING btree ("timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "polymarket_activity_wallet_external_key" ON "polymarket_activity" USING btree ("wallet_id","external_id");--> statement-breakpoint
CREATE INDEX "polymarket_activity_wallet_ts_idx" ON "polymarket_activity" USING btree ("wallet_id","timestamp");--> statement-breakpoint
CREATE INDEX "polymarket_activity_condition_idx" ON "polymarket_activity" USING btree ("condition_id");--> statement-breakpoint
CREATE UNIQUE INDEX "polymarket_positions_wallet_asset_key" ON "polymarket_positions" USING btree ("wallet_id","asset");--> statement-breakpoint
CREATE UNIQUE INDEX "polymarket_wallets_address_key" ON "polymarket_wallets" USING btree ("address");