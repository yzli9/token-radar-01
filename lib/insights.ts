// Insights for the token radar: summary statistics over a ranked board.
//
// This module is deliberately small and self-contained: it takes the board
// the model already produced and answers the questions a reader asks first
// — how concentrated is the top of the board, which categories dominate it,
// and which chains show up most often among the highest-ranked rows. None
// of it changes the ranking itself; it only describes what the ranking
// looks like, so the dashboard and the dossier can quote it without
// re-deriving anything from the snapshot.
//
// Every number here is computed from the board rows alone. A protocol that
// is not on the board cannot appear in an insight, and a row's implied
// value is taken as given, never re-scored. The functions are pure: the
// same board in always gives the same insights out, which is what the
// deterministic run needs.

import type { BoardRow } from './model.ts';

/** One category's share of the board, by row count and by implied value. */
export interface CategoryShare {
  category: string;
  rows: number;
  shareRows: number;
  impliedUsd: number;
  shareImplied: number;
}

/** One chain's share of the board, by row count. */
export interface ChainShare {
  chain: string;
  rows: number;
  shareRows: number;
}

/** The whole insight set for one board. */
export interface BoardInsights {
  rows: number;
  totalImpliedUsd: number;
  top10ImpliedUsd: number;
  top10Share: number;
  medianImpliedUsd: number;
  categories: CategoryShare[];
  chains: ChainShare[];
  oldestAgeDays: number | null;
  newestAgeDays: number | null;
}

/** The median of a sorted list of numbers; 0 for an empty list. */
function medianOf(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

/** Sum a list of numbers. */
function sumOf(values: number[]): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}

/**
 * Build the insight set for a board. Categories are grouped by the
 * category field as written, with a null category reported as "Uncategorized".
 * Chains are counted once per row per chain, so a protocol on three chains
 * contributes one row to each of the three chains.
 */
export function buildInsights(board: BoardRow[]): BoardInsights {
  const implied = board.map((row) => row.implied_value_usd);
  const totalImpliedUsd = sumOf(implied);
  const sortedImplied = [...implied].sort((a, b) => a - b);
  const top10 = [...implied].sort((a, b) => b - a).slice(0, 10);
  const top10ImpliedUsd = sumOf(top10);

  const byCategory = new Map<string, { rows: number; impliedUsd: number }>();
  const byChain = new Map<string, number>();
  const ages: number[] = [];

  for (const row of board) {
    const category = row.category ?? 'Uncategorized';
    const entry = byCategory.get(category) ?? { rows: 0, impliedUsd: 0 };
    entry.rows += 1;
    entry.impliedUsd += row.implied_value_usd;
    byCategory.set(category, entry);
    for (const chain of row.chains) {
      byChain.set(chain, (byChain.get(chain) ?? 0) + 1);
    }
    if (row.age_days !== null) ages.push(row.age_days);
  }

  const categories: CategoryShare[] = [...byCategory.entries()]
    .map(([category, entry]) => ({
      category,
      rows: entry.rows,
      shareRows: board.length === 0 ? 0 : entry.rows / board.length,
      impliedUsd: entry.impliedUsd,
      shareImplied: totalImpliedUsd === 0 ? 0 : entry.impliedUsd / totalImpliedUsd,
    }))
    .sort((a, b) => b.impliedUsd - a.impliedUsd);

  const chains: ChainShare[] = [...byChain.entries()]
    .map(([chain, rows]) => ({
      chain,
      rows,
      shareRows: board.length === 0 ? 0 : rows / board.length,
    }))
    .sort((a, b) => b.rows - a.rows);

  ages.sort((a, b) => a - b);
  return {
    rows: board.length,
    totalImpliedUsd,
    top10ImpliedUsd,
    top10Share: totalImpliedUsd === 0 ? 0 : top10ImpliedUsd / totalImpliedUsd,
    medianImpliedUsd: medianOf(sortedImplied),
    categories,
    chains,
    oldestAgeDays: ages.length === 0 ? null : ages[ages.length - 1]!,
    newestAgeDays: ages.length === 0 ? null : ages[0]!,
  };
}

/** One human-readable line per insight, for the run log. */
export function insightLines(insights: BoardInsights): string[] {
  const topCategory = insights.categories[0];
  const topChain = insights.chains[0];
  const lines = [
    `insights: ${insights.rows} rows, $${insights.totalImpliedUsd.toLocaleString('en-US')} total implied value, median $${insights.medianImpliedUsd.toLocaleString('en-US')}`,
    `insights: top 10 rows hold ${(insights.top10Share * 100).toFixed(1)}% of implied value`,
  ];
  if (topCategory !== undefined) {
    lines.push(
      `insights: largest category ${topCategory.category} (${topCategory.rows} rows, ${(topCategory.shareImplied * 100).toFixed(1)}% of implied value)`,
    );
  }
  if (topChain !== undefined) {
    lines.push(
      `insights: most common chain ${topChain.chain} (${topChain.rows} rows, ${(topChain.shareRows * 100).toFixed(1)}% of the board)`,
    );
  }
  if (insights.oldestAgeDays !== null && insights.newestAgeDays !== null) {
    lines.push(
      `insights: protocol age from ${insights.newestAgeDays} to ${insights.oldestAgeDays} days`,
    );
  }
  return lines;
}
