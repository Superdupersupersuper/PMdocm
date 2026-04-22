# pmdocm

Personal prediction markets trading dashboard — Polymarket + Kalshi, all in one place.

## What it does

- Plug in one or more **Polymarket** wallet addresses and pull activity via the public `data-api.polymarket.com` endpoints.
- Upload **Kalshi** "Your Activity" CSV exports to track fills and realized PnL.
- Analytics: daily PnL calendar, most profitable trades, average hold time, win rate.
- Journal: Notion-like morning plan + evening reflection, one entry per day, with risk budgeting.

Single-user, self-hosted, intended to run on Vercel.

## Status

Early scaffold. See [the plan](./docs/plan.md) (if present) or `.claude/` for build context.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- Neon Postgres + Drizzle ORM *(added in step 2)*
- shadcn/ui components *(added in step 2)*
- Tiptap for the journal *(added in step 6)*
- Vercel hosting

## Deploy

Push to `main`, connect the repo in Vercel, set the env vars listed in `.env.example`. Vercel handles the rest.
