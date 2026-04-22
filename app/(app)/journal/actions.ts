"use server";

import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { journalEntries } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";

type JsonDoc = Record<string, unknown>;

export type SaveJournalInput = {
  date: string; // YYYY-MM-DD
  section: "morning" | "evening";
  doc: JsonDoc;
  riskBudgetUsd?: string | null;
  riskUsedUsd?: string | null;
};

export async function saveJournalEntry(input: SaveJournalInput): Promise<void> {
  await requireAdmin();

  const column =
    input.section === "morning"
      ? journalEntries.morningDoc
      : journalEntries.eveningDoc;

  await db
    .insert(journalEntries)
    .values({
      date: input.date,
      morningDoc: input.section === "morning" ? input.doc : null,
      eveningDoc: input.section === "evening" ? input.doc : null,
      riskBudgetUsd: input.riskBudgetUsd ?? null,
      riskUsedUsd: input.riskUsedUsd ?? null,
    })
    .onConflictDoUpdate({
      target: journalEntries.date,
      set:
        input.section === "morning"
          ? {
              morningDoc: input.doc,
              updatedAt: new Date(),
              ...(input.riskBudgetUsd !== undefined && {
                riskBudgetUsd: input.riskBudgetUsd,
              }),
            }
          : {
              eveningDoc: input.doc,
              updatedAt: new Date(),
              ...(input.riskUsedUsd !== undefined && {
                riskUsedUsd: input.riskUsedUsd,
              }),
            },
    });

  // Reference `column` so linters don't flag it as unused when only one branch runs.
  void column;

  revalidatePath(`/journal/${input.date}`);
  revalidatePath("/journal");
}

export async function updateRiskAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const date = String(formData.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const budget = formData.get("riskBudgetUsd");
  const used = formData.get("riskUsedUsd");

  const budgetStr = budget ? String(budget).replace(/[$,]/g, "").trim() : "";
  const usedStr = used ? String(used).replace(/[$,]/g, "").trim() : "";

  await db
    .insert(journalEntries)
    .values({
      date,
      riskBudgetUsd: budgetStr || null,
      riskUsedUsd: usedStr || null,
    })
    .onConflictDoUpdate({
      target: journalEntries.date,
      set: {
        riskBudgetUsd: budgetStr || null,
        riskUsedUsd: usedStr || null,
        updatedAt: new Date(),
      },
    });

  revalidatePath(`/journal/${date}`);
  revalidatePath("/journal");
}

export async function listEntries() {
  return db
    .select({
      id: journalEntries.id,
      date: journalEntries.date,
      hasMorning: journalEntries.morningDoc,
      hasEvening: journalEntries.eveningDoc,
      riskBudgetUsd: journalEntries.riskBudgetUsd,
      riskUsedUsd: journalEntries.riskUsedUsd,
      updatedAt: journalEntries.updatedAt,
    })
    .from(journalEntries)
    .orderBy(asc(journalEntries.date));
}

export async function getEntry(date: string) {
  const rows = await db
    .select()
    .from(journalEntries)
    .where(eq(journalEntries.date, date))
    .limit(1);
  return rows[0] ?? null;
}
