import { readFileSync } from 'node:fs';
import { parseCsv } from './data.mjs';
import { runLab } from './engine.mjs';

const [, , candlePath, testFrom, signalPath] = process.argv;
if (!candlePath || !testFrom) {
  console.error('Usage: node zevaro-lab/bench.mjs OHLC.csv YYYY-MM-DD [signals.csv]');
  process.exitCode = 1;
} else {
  try {
    const candles = parseCsv(readFileSync(candlePath, 'utf8'));
    const report = runLab(candles, { testFrom }, signalPath ? readFileSync(signalPath, 'utf8') : undefined);
    const strategies = Object.fromEntries(Object.entries(report.strategies).map(([key, { curve, trades, ...metrics }]) => {
      const { bins, ...signals } = report.directional[key] ?? {};
      return [key, { ...metrics, signals }];
    }));
    const { settings, testStart, testEnd, rows, warmupRows, interval, assessment } = report;
    console.log(JSON.stringify({ settings, testStart, testEnd, rows, warmupRows, interval, assessment, strategies }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
