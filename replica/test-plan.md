# Verification

Run the numerical and CSV checks with `node --test zevaro-lab/tests/*.test.mjs`. The ten cases cover malformed or duplicate candles, broker date formats, sample replay, causality, stop/target collision, fees, position caps, abstention, drawdown shutdown, empty directional data and the evaluation verdict.

| Flow | Browser check |
| --- | --- |
| F01 | Run the generated dataset, import a daily OHLC archive, compare the result to the command-line run, select the doubled-cost curve, and return to the generated dataset. |
| F02 | Filter losses, paginate, expand a trade with Enter, export CSV and JSON, and inspect the historical reference summary. |
| Responsive | Test 390 px and 1440 px. Allow horizontal scrolling inside data tables while keeping the document inside the viewport. |

Historical validation used the public [FeziweMelvin MetaTrader 4 archive](https://github.com/FeziweMelvin/XAUUSD-Gold-Price/blob/main/XAU_1d_data.csv). The observed file contained 5,391 rows, from 2004-06-11 through 2025-06-06. Test trades used 2016-01-14 through 2025-06-06. Defaults were USD 10,000, 0.5% planned risk per trade, 57% confidence threshold, 4 bps all-in cost per side and a 10% drawdown cutoff.

| Model result | Historical test |
| --- | --- |
| Directional accuracy | 50.34% on 441 eligible predictions out of 2,425 non-flat candles |
| Brier score | 0.2515 vs 0.2506 for the training-sample prior |
| Net return | -9.66% vs -7.17% for the trend rule |
| Stress net return | -9.78% at twice the assumed transaction costs |
| Exposure | 213 model trades before the drawdown cutoff |

Directional accuracy counts eligible predictions even after simulation is stopped by the drawdown gate. It is distinct from trade win rate. Data is an unmodified third-party archive, not a broker execution record. A comparison of accuracy with HyperGrok requires common labelled dates, fees, instrument and model outputs.
