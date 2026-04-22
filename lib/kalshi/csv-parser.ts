import Papa from "papaparse";

// Kalshi's "Your Activity" CSV has shifted column names over time; we also
// want this to be forgiving of users who downloaded from different parts of
// the UI. Each normalized field lists every known header it can come from.
// When we hit a file with an unknown header we care about, we log it so we
// can grow this list. Rows we can't normalize become `skipped` with a reason.

type RawRow = Record<string, string>;

export type NormalizedFill = {
  fillId: string;
  tradeId: string | null;
  orderId: string | null;
  ticker: string;
  side: "yes" | "no";
  action: "buy" | "sell";
  count: number;
  price: string; // kept as string to preserve precision (numeric column)
  fees: string | null;
  realizedPnl: string | null;
  timestamp: Date;
  raw: RawRow;
};

export type ParseOutcome = {
  rows: NormalizedFill[];
  skipped: { row: RawRow; reason: string }[];
  detectedHeaders: string[];
};

const HEADER_MAP: Record<keyof Omit<NormalizedFill, "raw">, string[]> = {
  fillId: ["fill_id", "fillid", "id", "fill id"],
  tradeId: ["trade_id", "tradeid", "trade id"],
  orderId: ["order_id", "orderid", "order id"],
  ticker: ["ticker", "market_ticker", "market"],
  side: ["side", "outcome", "yes_no", "y/n"],
  action: ["action", "buy_sell", "direction", "taker_side"],
  count: ["count", "quantity", "contracts", "size"],
  price: ["price", "yes_price", "price_cents", "price (¢)"],
  fees: ["fees", "fee", "commission"],
  realizedPnl: [
    "realized_pnl",
    "realizedpnl",
    "pnl",
    "profit_loss",
    "realized profit/loss",
    "realized p/l",
  ],
  timestamp: [
    "timestamp",
    "created_at",
    "time",
    "date",
    "executed_at",
    "filled_at",
  ],
};

export function parseKalshiCsv(csvText: string): ParseOutcome {
  const result = Papa.parse<RawRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => v.trim(),
  });

  const rows: NormalizedFill[] = [];
  const skipped: { row: RawRow; reason: string }[] = [];
  const detectedHeaders = result.meta.fields ?? [];

  for (const raw of result.data) {
    const normalized = normalizeRow(raw);
    if ("reason" in normalized) {
      skipped.push({ row: raw, reason: normalized.reason });
    } else {
      rows.push(normalized);
    }
  }

  return { rows, skipped, detectedHeaders };
}

function normalizeRow(
  raw: RawRow,
): NormalizedFill | { reason: string } {
  const get = (key: keyof typeof HEADER_MAP): string | undefined => {
    for (const candidate of HEADER_MAP[key]) {
      const v = raw[candidate];
      if (v !== undefined && v !== "") return v;
    }
    return undefined;
  };

  const fillId = get("fillId");
  if (!fillId) return { reason: "missing fill id" };

  const ticker = get("ticker");
  if (!ticker) return { reason: "missing ticker" };

  const sideRaw = get("side")?.toLowerCase();
  const side = normalizeSide(sideRaw);
  if (!side) return { reason: `unrecognized side "${sideRaw ?? "<empty>"}"` };

  const actionRaw = get("action")?.toLowerCase();
  const action = normalizeAction(actionRaw);
  if (!action)
    return { reason: `unrecognized action "${actionRaw ?? "<empty>"}"` };

  const countStr = get("count");
  const count = countStr !== undefined ? Number(countStr) : NaN;
  if (!Number.isFinite(count) || count <= 0) {
    return { reason: `bad count "${countStr ?? ""}"` };
  }

  const priceStr = get("price");
  if (!priceStr) return { reason: "missing price" };
  const price = normalizePrice(priceStr);
  if (price === null) return { reason: `bad price "${priceStr}"` };

  const feesStr = get("fees");
  const pnlStr = get("realizedPnl");
  const timestampStr = get("timestamp");
  if (!timestampStr) return { reason: "missing timestamp" };
  const timestamp = new Date(timestampStr);
  if (Number.isNaN(timestamp.getTime())) {
    return { reason: `bad timestamp "${timestampStr}"` };
  }

  return {
    fillId,
    tradeId: get("tradeId") ?? null,
    orderId: get("orderId") ?? null,
    ticker,
    side,
    action,
    count: Math.trunc(count),
    price,
    fees: feesStr ? normalizeMoney(feesStr) : null,
    realizedPnl: pnlStr ? normalizeMoney(pnlStr) : null,
    timestamp,
    raw,
  };
}

function normalizeSide(v: string | undefined): "yes" | "no" | null {
  if (!v) return null;
  if (v === "yes" || v === "y" || v === "true" || v === "1") return "yes";
  if (v === "no" || v === "n" || v === "false" || v === "0") return "no";
  return null;
}

function normalizeAction(v: string | undefined): "buy" | "sell" | null {
  if (!v) return null;
  if (v === "buy" || v === "b") return "buy";
  if (v === "sell" || v === "s") return "sell";
  return null;
}

// Kalshi sometimes uses cents (0-100), sometimes dollars (0-1). Heuristic:
// if > 1 and <= 100, treat as cents and convert to dollars. Keep as string
// to avoid float rounding in the DB numeric column.
function normalizePrice(raw: string): string | null {
  const cleaned = raw.replace(/[¢$,]/g, "").trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  if (n > 1 && n <= 100) {
    // cents → dollars
    return (n / 100).toFixed(4);
  }
  return n.toFixed(4);
}

function normalizeMoney(raw: string): string | null {
  const cleaned = raw.replace(/[$,()]/g, "").trim();
  const negative = /^\(.*\)$/.test(raw);
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return (negative ? -n : n).toFixed(4);
}

// Hash helper for CSV upload dedupe. Web crypto so it runs in any runtime.
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
