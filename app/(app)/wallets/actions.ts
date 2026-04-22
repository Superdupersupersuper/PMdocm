"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import {
  polymarketActivity,
  polymarketPositions,
  polymarketWallets,
} from "@/lib/db/schema";
import { syncWallet } from "@/lib/polymarket/sync";
import { requireAdmin } from "@/lib/session";

const addressSchema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{40}$/i, "Not a valid 0x… wallet address");

const labelSchema = z
  .string()
  .trim()
  .max(80)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

export async function addWalletAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const parsed = addressSchema.safeParse(formData.get("address") ?? "");
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid" };
  }
  const label = labelSchema.parse(formData.get("label") ?? "");
  const address = parsed.data.toLowerCase();

  try {
    await db
      .insert(polymarketWallets)
      .values({ address, label })
      .onConflictDoNothing({ target: polymarketWallets.address });
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }

  revalidatePath("/wallets");
  return { ok: true, message: "Wallet added. Click Refresh to pull activity." };
}

export async function refreshWalletAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;
  try {
    await syncWallet(id);
  } catch (err) {
    // Surface via revalidation; errors are rendered from DB state (lastSyncError)
    // would require an extra column. For now we swallow and log.
    console.error("[wallets] refresh failed", err);
  }
  revalidatePath("/wallets");
}

export async function removeWalletAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;

  await db
    .delete(polymarketActivity)
    .where(eq(polymarketActivity.walletId, id));
  await db
    .delete(polymarketPositions)
    .where(eq(polymarketPositions.walletId, id));
  await db.delete(polymarketWallets).where(eq(polymarketWallets.id, id));

  revalidatePath("/wallets");
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
