# Holdout results · XAUUSD D1

[Protocol frozen before evaluation](holdout-v2-plan.md). Source: [Infinox MT5 snapshot archive](https://github.com/simom1/XAUUSD-history), `XAUUSD_OHLC_M5-D1_2026-11-17/D1_2007-06-22_2026-11-17/XAUUSD_D1.parquet`. Archive fingerprint (SHA-256): `f0932718e6a6757d57b8296767b165d813ff58d874f99b34c173ce4dc89824fe`. Convert `time_utc,open,high,low,close` to sorted CSV, label the first field `date`, and remove the final row. Reproduce with `node zevaro-lab/bench.mjs infinox-d1.csv 2025-06-09`.

The 372 execution candles span 2025-06-09 21:00 UTC through 2026-11-15 22:00 UTC (opening timestamps). All periods, costs and fill rules were matched. Directional accuracy is computed only for that strategy's eligible signals, so its denominator differs across strategies. Brier scores use the same 372 observations.

| Strategy | Net | Max drawdown | Trades | Direction | Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| AI V2 | −2.03% | 2.54% | 78 | 52.56% on 78 | 0.2499 |
| AI V1 | −0.75% | 3.68% | 155 | 56.13% on 155 | 0.2515 |
| EMA 8/24 | +8.89% | 3.14% | 313 | 53.99% on 313 | — |
| AI V2, double cost | −3.04% | 3.21% | 78 | — | — |

Directional prior Brier was 0.24997. The approximate paired 90% interval for mean V2 excess return per candle relative to EMA was −5.41 to −0.50 basis points. V2 lowered drawdown and Brier relative to V1 but did not demonstrate superior trade returns. The implementation was not retuned to this holdout.

## External methods

[HyperGrok's research instructions](https://github.com/galleonlabs/hypergrok-trading-desk/blob/main/skills/desk-strategy-lab/SKILL.md) describe a process for user-specified rules, not a fixed set of spot-gold signals. [Its data bundle tool](https://github.com/galleonlabs/hypergrok-trading-desk/blob/main/docs/RESEARCH_DATASETS.md) handles Hyperliquid perpetual-market feeds. No comparable score was assigned.

[Traxindo's official class listing](https://lynk.id/traxindo/5E2x7Qq) confirms the two Chen Kuo Sen methods but does not publish complete rules. No exact implementation or score is available. The lab accepts independently generated signals for any method whose files the operator can use. The CSV must include one `timestamp,side` row per signal candle, in the exported order and with the original UTC candle timestamps, using `LONG`, `SHORT` or `FLAT`. Each row is a direction known as of that candle's close. The lab applies its same next-open fills and costs. CSV import cannot validate how the original directions were obtained or reproduce proprietary order execution. A matched `LONG` control generated for the 372 rows reproduces the existing always-long baseline.
