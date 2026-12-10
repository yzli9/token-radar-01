[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/yzli9/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/yzli9/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Radar — pre-token protocols ranked by implied value

A make.fun entry for [token-radar-01](https://make.fun/bounty/token-radar-01): a
program that reads a sealed DefiLlama snapshot of 758 protocols and hands in a
web dashboard ranking the protocols that record no token yet by what their
launch would be worth, each with the steps to farm it.

## What it does

- **198 ranked rows**: all 40 watchlist protocols (TVL ≥ $50M, no token on
  record), every rankable pre-token protocol below the floor (138), and the 20
  largest rankable pre-token protocols above the floor that the watchlist rule
  left out. Rankable means pre-token and not a wrapped, staked or bridged
  product of a token that already trades (Binance staked ETH, WBTC and the
  like are excluded, not crowned). Live-token protocols are never ranked — they are shown apart with
  their market cap, a market fact, not a model claim.
- **Model radar-2** (in `lib/model.ts`, stated on the dashboard and recomputed
  in the page so any row can be checked by hand):

  `implied = round(TVL × 0.30 × growthMult × maturityMult × chainMult × sizeMult)`

  where `growthMult = 1 + clamp(change_7d, -50, +150)/100 × 0.70`,
  `maturityMult = 0.55 + min(age_days, 1460)/1460 × 0.45`,
  `chainMult = 1 + min(chains − 1, 6) × 0.025`, and
  `sizeMult = 1 + min(log10(TVL/$5M), 2.7) × 0.02`. No protocol name is ever
  special-cased; the same function scores every row, so a future snapshot
  re-ranks itself.
- **Farm plans**: 7 steps per protocol, derived from its category, chains, TVL
  and age — a safety step, a category-specific action, a second-chain surface,
  a weekly cadence, a hold window (30–60 days), claim safety, and an exit —
  each with a cost and a time.
- **Dashboard** (`dashboard/`, no network, no framework): sortable board,
  search, category filter, chain filter, watchlist-only toggle, pre-token /
  live-token tabs, and a detail view for every protocol with its model
  breakdown and farm plan.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|dir>
```

Node 22, standard library only. The program writes `board.json`, `data.js`,
`dashboard/`, `screenshots/` and `dossier.json` into the output directory,
and is deterministic — the same snapshot gives the same bytes on every run.

## Caveats

Implied value is this entry's own model claim, never make.fun's, and never a
prediction of whether or when a token is issued. A protocol "records no token"
means its DefiLlama record carries none; it may still have one. Farm steps are
a starting plan, not financial advice — never pay anyone to claim for you.
