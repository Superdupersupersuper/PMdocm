import type { ClosedTrade } from "./lot-matching";
import type { DailyPnl } from "./pnl";

export type AggregateStats = {
  totalClosedTrades: number;
  winRate: number; // 0..1
  avgWin: number;
  avgLoss: number;
  expectancy: number; // avg pnl per closed trade
  avgHoldMillis: number;
  totalRealizedPnl: number;
  totalFees: number;
  bestTrade: ClosedTrade | null;
  worstTrade: ClosedTrade | null;
  sharpeDaily: number | null; // over daily pnl series; null if < 2 samples
};

export function computeStats(
  closed: ClosedTrade[],
  daily: DailyPnl[],
): AggregateStats {
  if (closed.length === 0) {
    return {
      totalClosedTrades: 0,
      winRate: 0,
      avgWin: 0,
      avgLoss: 0,
      expectancy: 0,
      avgHoldMillis: 0,
      totalRealizedPnl: 0,
      totalFees: 0,
      bestTrade: null,
      worstTrade: null,
      sharpeDaily: sharpe(daily.map((d) => d.pnl)),
    };
  }

  let wins = 0;
  let winSum = 0;
  let losses = 0;
  let lossSum = 0;
  let totalHold = 0;
  let totalPnl = 0;
  let totalFees = 0;
  let best = closed[0];
  let worst = closed[0];

  for (const t of closed) {
    totalPnl += t.realizedPnl;
    totalFees += t.fees;
    totalHold += t.holdMillis;
    if (t.realizedPnl > 0) {
      wins += 1;
      winSum += t.realizedPnl;
    } else if (t.realizedPnl < 0) {
      losses += 1;
      lossSum += t.realizedPnl;
    }
    if (t.realizedPnl > best.realizedPnl) best = t;
    if (t.realizedPnl < worst.realizedPnl) worst = t;
  }

  return {
    totalClosedTrades: closed.length,
    winRate: wins / closed.length,
    avgWin: wins > 0 ? winSum / wins : 0,
    avgLoss: losses > 0 ? lossSum / losses : 0,
    expectancy: totalPnl / closed.length,
    avgHoldMillis: totalHold / closed.length,
    totalRealizedPnl: totalPnl,
    totalFees,
    bestTrade: best,
    worstTrade: worst,
    sharpeDaily: sharpe(daily.map((d) => d.pnl)),
  };
}

function sharpe(series: number[]): number | null {
  if (series.length < 2) return null;
  const mean = series.reduce((s, v) => s + v, 0) / series.length;
  const variance =
    series.reduce((s, v) => s + (v - mean) ** 2, 0) / (series.length - 1);
  const stdev = Math.sqrt(variance);
  if (stdev === 0) return null;
  // Daily Sharpe without risk-free rate. Callers can annualize if they want.
  return mean / stdev;
}

export function formatHold(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const mins = ms / 60_000;
  if (mins < 60) return `${mins.toFixed(0)}m`;
  const hrs = mins / 60;
  if (hrs < 24) return `${hrs.toFixed(1)}h`;
  const days = hrs / 24;
  return `${days.toFixed(1)}d`;
}

export function formatUsd(
  n: number,
  opts: { signed?: boolean } = {},
): string {
  const abs = Math.abs(n);
  const str = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (opts.signed) {
    const sign = n > 0 ? "+" : n < 0 ? "−" : "";
    return `${sign}$${str}`;
  }
  return `${n < 0 ? "−" : ""}$${str}`;
}
