"use server";

import { revalidatePath } from "next/cache";
import { eq, desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { kalshiCsvUploads, kalshiFills } from "@/lib/db/schema";
import { parseKalshiCsv, sha256Hex } from "@/lib/kalshi/csv-parser";
import { requireAdmin } from "@/lib/session";

export type UploadResult =
  | {
      ok: true;
      filename: string;
      rowsInserted: number;
      rowsDeduped: number;
      rowsSkipped: number;
      skippedReasons: string[];
      detectedHeaders: string[];
    }
  | { ok: false; error: string };

export async function uploadKalshiCsvAction(
  _prev: UploadResult | null,
  formData: FormData,
): Promise<UploadResult> {
  await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Pick a CSV file first." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "File is larger than 10 MB." };
  }

  const text = await file.text();
  const contentHash = await sha256Hex(text);

  const existing = await db
    .select({ id: kalshiCsvUploads.id })
    .from(kalshiCsvUploads)
    .where(eq(kalshiCsvUploads.contentHash, contentHash))
    .limit(1);
  if (existing.length > 0) {
    return {
      ok: false,
      error: "This exact CSV was already uploaded (same content hash).",
    };
  }

  const parsed = parseKalshiCsv(text);
  if (parsed.rows.length === 0 && parsed.skipped.length === 0) {
    return {
      ok: false,
      error:
        "CSV had no rows. Make sure this is Kalshi's 'Your Activity' export.",
    };
  }

  const [upload] = await db
    .insert(kalshiCsvUploads)
    .values({
      filename: file.name,
      rowCount: parsed.rows.length,
      contentHash,
    })
    .returning({ id: kalshiCsvUploads.id });

  let inserted = 0;
  if (parsed.rows.length > 0) {
    const toInsert = parsed.rows.map((r) => ({
      uploadId: upload.id,
      fillId: r.fillId,
      tradeId: r.tradeId,
      orderId: r.orderId,
      ticker: r.ticker,
      side: r.side,
      action: r.action,
      count: r.count,
      price: r.price,
      fees: r.fees,
      realizedPnl: r.realizedPnl,
      timestamp: r.timestamp,
      raw: r.raw,
    }));

    for (const batch of chunkArray(toInsert, 200)) {
      const result = await db
        .insert(kalshiFills)
        .values(batch)
        .onConflictDoNothing({ target: kalshiFills.fillId })
        .returning({ id: kalshiFills.id });
      inserted += result.length;
    }
  }

  revalidatePath("/kalshi");

  const uniqueReasons = Array.from(
    new Set(parsed.skipped.map((s) => s.reason)),
  );

  return {
    ok: true,
    filename: file.name,
    rowsInserted: inserted,
    rowsDeduped: parsed.rows.length - inserted,
    rowsSkipped: parsed.skipped.length,
    skippedReasons: uniqueReasons.slice(0, 5),
    detectedHeaders: parsed.detectedHeaders,
  };
}

export async function deleteUploadAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;
  // Wipe fills from this upload, then the upload itself.
  await db.delete(kalshiFills).where(eq(kalshiFills.uploadId, id));
  await db.delete(kalshiCsvUploads).where(eq(kalshiCsvUploads.id, id));
  revalidatePath("/kalshi");
}

export async function recentUploads() {
  return db
    .select()
    .from(kalshiCsvUploads)
    .orderBy(desc(kalshiCsvUploads.uploadedAt))
    .limit(20);
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
