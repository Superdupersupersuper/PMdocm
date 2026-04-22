# pmdocm

Personal prediction markets trading dashboard — Polymarket + Kalshi, all in one place.

- **Polymarket** activity pulled read-only from the public `data-api.polymarket.com` by wallet address
- **Kalshi** activity via CSV upload (the "Your Activity" export)
- **Analytics** — unified trades table, daily PnL calendar, top trades by PnL, win rate / avg hold time / expectancy, equity curve
- **Journal** — Notion-like rich-text morning plan + evening reflection per day, plus a risk budget
- **Single-user** — password-gated, no signup flow
- **Hosted on Vercel**, backed by Neon Postgres

---

## Deploying to Vercel (5-minute click-through)

You do not need to run any commands. Everything happens in the Vercel UI.

1. **Go to [vercel.com/new](https://vercel.com/new)** and sign in with GitHub.
2. On the "Import Git Repository" screen, find **`superdupersupersuper/pmdocm`** and click **Import**.
   - If it doesn't appear, click *Adjust GitHub App Permissions* and grant access to this repo.
3. On the configure screen, expand **Environment Variables** and add these three:

   | Name              | Value                                                                                                   |
   | ----------------- | ------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`    | your Neon connection string (Neon dashboard → Connection Details → "Pooled connection")                 |
   | `ADMIN_PASSWORD`  | whatever password you want to use to log in                                                             |
   | `SESSION_SECRET`  | any long random string (Vercel will even generate one if you click the suggest button, or use any UUID) |

   Leave everything else at defaults. Root directory = repo root.
4. Click **Deploy**.

On the first deploy, the build runs `scripts/migrate.mjs` before `next build`. That script connects to your Neon DB and creates the tables for you. You'll see `[migrate] applying 0000_curly_wolfpack.sql` in the build log. Subsequent deploys only apply new migrations.

When the deploy finishes, open the URL Vercel gives you, enter your `ADMIN_PASSWORD`, and you're in.

### After the first deploy

- Go to **Wallets** → paste your Polymarket wallet address (0x…) → click **Refresh** to pull history.
- Go to **Kalshi** → drag-drop your "Your Activity" CSV from Kalshi.
- Everything else (Trades, Calendar, Top trades, Stats, Journal) populates automatically from the data you connect.

---

## Local development (optional)

If you want to run it locally too:

```bash
git clone https://github.com/superdupersupersuper/pmdocm.git
cd pmdocm
cp .env.example .env.local    # fill in the three env vars
npm install
npm run migrate               # create tables in your Neon DB
npm run dev                   # http://localhost:3000
```

Drizzle studio (browse the DB visually):

```bash
npm run db:studio
```

---

## Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- **Neon Postgres** via `@neondatabase/serverless`
- **Drizzle ORM** + raw `pg` migrator (invoked during `next build`)
- **Tiptap** for the journal rich text
- **jose** for the session cookie
- **papaparse** for Kalshi CSV parsing
- **Vercel** hosting

Proxy (site-wide auth gate) lives at `proxy.ts` — Next 16 renamed `middleware.ts` to `proxy.ts`.

---

## Repo tour

| Path | What |
|---|---|
| `app/(app)/` | All authenticated pages: dashboard, wallets, kalshi, trades, analytics/*, journal/* |
| `app/login/` | Login page (public) |
| `app/api/auth/` | Login + logout route handlers |
| `lib/auth.ts` · `lib/session.ts` | JWT session cookie + `requireAdmin()` for server actions |
| `lib/db/` | Drizzle schema and Neon HTTP client |
| `lib/polymarket/` | `client.ts` (public data-api wrapper) + `sync.ts` (upserts activity/positions) |
| `lib/kalshi/csv-parser.ts` | Forgiving Kalshi CSV normalizer |
| `lib/analytics/` | `feed.ts` (unified trade events) · `lot-matching.ts` (FIFO round-trips) · `pnl.ts` · `stats.ts` |
| `drizzle/*.sql` | Versioned schema migrations |
| `scripts/migrate.mjs` | Applies pending migrations on every deploy |

---

## Rotating credentials

The Neon connection string was shared in chat during bootstrap. Before the app has real data in it, rotate it: Neon console → your project → Roles → reset password for `neondb_owner`. Then update `DATABASE_URL` in Vercel env vars and redeploy.
