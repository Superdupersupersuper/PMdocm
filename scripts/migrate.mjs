#!/usr/bin/env node
/**
 * Apply all SQL migrations in ./drizzle/ that haven't been applied yet.
 *
 * This runs as part of `next build` on Vercel (see package.json "build"). We
 * use raw `pg` instead of the drizzle-kit migrator so the build doesn't need
 * any dev-only tooling at runtime and errors are easy to read.
 *
 * Tracking: __migrations(name text primary key, applied_at timestamptz)
 */

import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

// Load env from .env.local for local dev. On Vercel the env comes from the
// platform and this import is a no-op if the file isn't there.
try {
  const dotenv = await import("dotenv");
  dotenv.config({ path: ".env.local" });
} catch {
  /* dotenv is devDep-only; missing is fine if env comes from the platform. */
}

const { Client } = pg;
const MIGRATIONS_DIR = resolve(process.cwd(), "drizzle");

async function main() {
  if (process.env.SKIP_MIGRATIONS === "1") {
    console.log("[migrate] SKIP_MIGRATIONS=1, skipping");
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error(
      "[migrate] DATABASE_URL not set. Skipping migrations. (Set it in Vercel env.)",
    );
    return;
  }

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("[migrate] no migration files found");
    return;
  }

  const client = new Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();

    await client.query(`
      CREATE TABLE IF NOT EXISTS __migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const { rows: applied } = await client.query(
      "SELECT name FROM __migrations",
    );
    const appliedSet = new Set(applied.map((r) => r.name));

    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`[migrate] skip ${file} (already applied)`);
        continue;
      }
      const sql = readFileSync(resolve(MIGRATIONS_DIR, file), "utf8");
      console.log(`[migrate] applying ${file}`);

      await client.query("BEGIN");
      try {
        // Drizzle separates statements with `--> statement-breakpoint`; run
        // each independently so errors point at the right block.
        const statements = sql
          .split("--> statement-breakpoint")
          .map((s) => s.trim())
          .filter((s) => s.length > 0);

        for (const stmt of statements) {
          await client.query(stmt);
        }
        await client.query(
          "INSERT INTO __migrations (name) VALUES ($1) ON CONFLICT DO NOTHING",
          [file],
        );
        await client.query("COMMIT");
        console.log(`[migrate] ✓ ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`[migrate] ✗ ${file}`, err);
        throw err;
      }
    }

    console.log("[migrate] done");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[migrate] fatal", err);
  process.exit(1);
});
