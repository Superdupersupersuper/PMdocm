import { z } from "zod";

// data-api.polymarket.com is the public on-chain activity API.
// No auth required — all queries are by wallet address.
const BASE_URL = "https://data-api.polymarket.com";

// Activity rows from /activity. The API sometimes adds or renames fields;
// we keep every unknown field in `raw` and only validate the ones we read.
const activitySchema = z
  .object({
    // Identity / dedupe
    transactionHash: z.string().optional(),
    // Some response shapes use `id`, others `eventId` — accept both.
    id: z.string().optional(),
    eventId: z.string().optional(),

    // Activity classification
    type: z.string(), // TRADE | SPLIT | MERGE | REDEEM | REWARD | CONVERSION
    side: z.enum(["BUY", "SELL"]).optional(),

    // Market / asset
    conditionId: z.string().optional(),
    asset: z.string().optional(),
    outcome: z.string().optional(),
    title: z.string().optional(),
    slug: z.string().optional(),

    // Sizes / prices — the API returns either string or number, handle both.
    size: z.union([z.string(), z.number()]).optional(),
    price: z.union([z.string(), z.number()]).optional(),
    usdcSize: z.union([z.string(), z.number()]).optional(),

    // When
    timestamp: z.union([z.number(), z.string()]),

    // User (echoed back)
    proxyWallet: z.string().optional(),
  })
  .passthrough();

export type PolymarketActivityRow = z.infer<typeof activitySchema>;

const activityResponseSchema = z.array(activitySchema);

const positionSchema = z
  .object({
    conditionId: z.string().optional(),
    asset: z.string(),
    outcome: z.string().optional(),
    title: z.string().optional(),
    size: z.union([z.string(), z.number()]).optional(),
    avgPrice: z.union([z.string(), z.number()]).optional(),
    realizedPnl: z.union([z.string(), z.number()]).optional(),
    cashPnl: z.union([z.string(), z.number()]).optional(),
    percentPnl: z.union([z.string(), z.number()]).optional(),
    currentValue: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough();

export type PolymarketPositionRow = z.infer<typeof positionSchema>;

const positionsResponseSchema = z.array(positionSchema);

async function get<T>(
  path: string,
  params: Record<string, string | number>,
  schema: z.ZodType<T>,
): Promise<T> {
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    // Short-ish cache; callers control overall freshness.
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      `Polymarket ${path} returned ${res.status}: ${await res.text().catch(() => "<no body>")}`,
    );
  }
  const body = (await res.json()) as unknown;
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error(
      `Polymarket ${path} response shape unexpected: ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

export async function getActivity(
  address: string,
  opts: { limit?: number; offset?: number } = {},
): Promise<PolymarketActivityRow[]> {
  return get(
    "/activity",
    {
      user: address,
      limit: opts.limit ?? 500,
      offset: opts.offset ?? 0,
    },
    activityResponseSchema,
  );
}

export async function getPositions(
  address: string,
): Promise<PolymarketPositionRow[]> {
  return get(
    "/positions",
    { user: address },
    positionsResponseSchema,
  );
}

// Fetch all activity pages. Stops when a page is shorter than the page size.
export async function getAllActivity(
  address: string,
  pageSize = 500,
  maxPages = 40, // safety cap: 20k rows
): Promise<PolymarketActivityRow[]> {
  const out: PolymarketActivityRow[] = [];
  for (let page = 0; page < maxPages; page++) {
    const rows = await getActivity(address, {
      limit: pageSize,
      offset: page * pageSize,
    });
    out.push(...rows);
    if (rows.length < pageSize) break;
  }
  return out;
}

// Normalize an external-id for dedup. Prefer transactionHash+asset so re-pulls
// are idempotent even if the API re-orders rows.
export function externalIdOf(row: PolymarketActivityRow): string {
  const base =
    row.transactionHash ??
    row.id ??
    row.eventId ??
    `${row.type}:${row.timestamp}:${row.asset ?? row.conditionId ?? ""}`;
  return `${base}|${row.asset ?? row.conditionId ?? ""}|${row.side ?? ""}`;
}

// Parse the timestamp field which may be seconds-since-epoch or ISO-ish string.
export function parseTimestamp(value: number | string): Date {
  if (typeof value === "number") {
    // Treat >= 10^12 as ms, otherwise seconds.
    return new Date(value >= 1e12 ? value : value * 1000);
  }
  const asNum = Number(value);
  if (!Number.isNaN(asNum) && String(asNum) === value) {
    return new Date(asNum >= 1e12 ? asNum : asNum * 1000);
  }
  return new Date(value);
}

export function asNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}
