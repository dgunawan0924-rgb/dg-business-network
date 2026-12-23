import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { demoCandles, parseCsv } from '../data.mjs';
import { buildPredictions, assessment, defaults, fillTrade, modelDecision, runLab } from '../engine.mjs';

const csv = readFileSync(new URL('../example.csv', import.meta.url), 'utf8');

test('sample CSV reproduces the bundled candles', () => assert.deepEqual(parseCsv(csv), demoCandles()));

test('validates duplicate dates, short files, and contradictory candle ranges', () => {
  const lines = csv.trim().split('\n');
  assert.throws(() => parseCsv(lines.slice(0, 5).join('\n')), /300–20.000/);
  assert.throws(() => parseCsv([lines[0], lines[1], ...lines.slice(1)].join('\n')), /unik/);
  lines[2] = lines[2].replace(/,([\d.]+),([\d.]+),/, ',$1,0.1,');
  assert.throws(() => parseCsv(lines.join('\n')), /OHLC tidak valid/);
});

test('supports broker timestamps with seconds, milliseconds and ISO fractions', () => {
  const values = demoCandles().slice(0, 300);
  for (const format of [t => t / 1000, t => t, t => new Date(t).toISOString(), t => new Date(t).toISOString().slice(0, 10).replaceAll('-', '.') + ' 00:00']) {
    const raw = values.map(bar => [format(bar.time), bar.open, bar.high, bar.low, bar.close].join(';'));
    assert.deepEqual(parseCsv(['Timestamp;Open;High;Low;Close', ...raw].join('\r\n')), values);
  }
});

test('changing future prices cannot change earlier model outputs', () => {
  const original = demoCandles().slice(0, 475);
  const changed = original.map((bar, i) => i < 428 ? bar : ({
    ...bar, open: bar.open * 1.5, close: bar.close * 1.7, high: bar.high * 1.8,
  }));
  const a = buildPredictions(original, 320);
  const b = buildPredictions(changed, 320);
  assert.deepEqual(a.slice(0, 107), b.slice(0, 107));
  assert.equal(a[107].pUp, b[107].pUp);
  assert.notDeepEqual(a[107].bar, b[107].bar);
  assert.ok(a.every(point => point.trainedThrough <= point.signalTime && point.signalTime < point.bar.time));
});

test('conservative fill takes the stop when both boundaries touch, on both sides', () => {
  const candle = { open: 2000, high: 2050, low: 1950, close: 2020 };
  for (const side of [-1, 1]) {
    const result = fillTrade(candle, side, 12, 10000, defaults);
    assert.equal(result.exitReason, 'Stop (dua batas tersentuh)');
    assert.equal(result.exit, result.stop);
    assert.ok(result.net < 0 && result.fees > 0);
    assert.ok(Math.abs(result.net + result.risk) < 1e-9);
    assert.ok(result.risk <= defaults.capital * defaults.riskPct / 100 + 1e-8);
    assert.ok(result.quantity * result.entry <= defaults.capital + 1e-8);
  }
});

test('higher all-in costs reduce returns for a fixed unleveraged fill', () => {
  const candle = { open: 2000, high: 2010, low: 1997, close: 2009 };
  const leveragedByBudget = { ...defaults, riskPct: 2 };
  const low = fillTrade(candle, 1, 3, 10000, { ...leveragedByBudget, costBps: 4 });
  const high = fillTrade(candle, 1, 3, 10000, { ...leveragedByBudget, costBps: 8 });
  assert.equal(low.quantity, high.quantity);
  assert.ok(high.fees > low.fees && high.net < low.net);
});

test('model can abstain because of disagreement, volatility, or confidence', () => {
  assert.equal(modelDecision({ volatility: 1, disagreement: .02, pUp: .62 }, .57).side, 1);
  assert.equal(modelDecision({ volatility: 1, disagreement: .02, pUp: .30 }, .57).side, -1);
  assert.equal(modelDecision({ volatility: 1.2, disagreement: .22, pUp: .81 }, .57).side, 0);
  assert.equal(modelDecision({ volatility: 2.8, disagreement: .02, pUp: .81 }, .57).side, 0);
  assert.equal(modelDecision({ volatility: 1, disagreement: .02, pUp: .56 }, .57).side, 0);
});

test('walk-forward reports consistent samples and risk stop; repeats exactly', () => {
  const data = demoCandles();
  const result = runLab(data, { maxDrawdownPct: 2 });
  assert.deepEqual(runLab(data, { maxDrawdownPct: 2 }), result);
  const { evaluation, periods, strategies } = result;
  assert.equal(evaluation.count, data.length - Math.floor(.55 * data.length) - 1);
  assert.equal(periods.reduce((total, period) => total + period.count, 0), evaluation.count);
  assert.equal(evaluation.bins.reduce((total, bin) => total + bin.n, 0), evaluation.count);
  assert.ok(evaluation.brier >= 0 && evaluation.brier <= 1);
  for (const strategy of Object.values(strategies)) {
    assert.equal(strategy.curve.length, evaluation.count + 1);
    const first = strategy.curve.findIndex(point => point.equity <= defaults.capital * .98);
    if (first >= 0) assert.ok(strategy.curve.slice(first).every(point => point.equity === strategy.curve[first].equity));
  }
  assert.ok(strategies.long.halted);
  assert.throws(() => runLab(data, { riskPct: 15 }), /riskPct/);
});

test('flat inputs yield empty directional metrics without non-finite calculations', () => {
  const flat = demoCandles().slice(0, 300).map(bar => ({ ...bar, open: 2000, high: 2000, low: 2000, close: 2000 }));
  const result = runLab(flat);
  assert.equal(result.lastReview.pUp, .5);
  assert.equal(result.evaluation.count, 0);
  assert.equal(result.evaluation.brier, null);
  assert.equal(result.strategies.model.count, 0);
});

test('assessment exposes poor evidence and only passes on a common positive benchmark', () => {
  const evaluation = { classified: 100, brier: .23, priorBrier: .25 };
  const model = { count: 40, netReturn: .04, halted: false };
  const trend = { netReturn: .03 };
  const stress = { netReturn: .005, halted: false };
  assert.equal(assessment(evaluation, model, trend, stress).code, 'passed');
  const poor = assessment({ ...evaluation, brier: .26 }, model, trend, { ...stress, netReturn: -.01 });
  assert.equal(poor.code, 'review');
  assert.equal(poor.reasons.length, 2);
  assert.equal(assessment({ ...evaluation, classified: 10 }, model, trend, stress).code, 'insufficient');
});

test('fixed UTC holdout begins on the first observable execution candle', () => {
  const data = demoCandles();
  const report = runLab(data, { testFrom: '2025-01-01' });
  assert.equal(report.testStart.slice(0, 10), '2025-01-01');
  assert.ok(report.signalTimes[0] < report.testStart);
  assert.equal(report.directional.model.count, report.directional.legacy.count);
  assert.ok(report.interval.low <= report.interval.high);
  assert.throws(() => runLab(data, { testFrom: '2025-02-30' }), /tanggal UTC/);
  assert.throws(() => runLab(data, { testFrom: '2021-01-11' }), /120 candle/);
  assert.throws(() => runLab(data, { testFrom: '2025-10-15' }), /30 candle/);
});

test('external signals must match every signal timestamp and get an identical fill model', () => {
  const data = demoCandles().slice(0, 330);
  const report = runLab(data);
  const toCsv = rows => 'timestamp,side\n' + rows.join('\n');
  const dates = report.signalTimes.map(time => time + ',LONG');
  const withSignals = runLab(data, {}, toCsv(dates));
  assert.deepEqual(withSignals.strategies.external.curve, report.strategies.long.curve);
  assert.equal(withSignals.strategies.external.fees, report.strategies.long.fees);
  assert.throws(() => runLab(data, {}, toCsv(dates.slice(1))), /tepat/);
  assert.throws(() => runLab(data, {}, toCsv([dates[1], ...dates.slice(1)])), /timestamp/);
  assert.throws(() => runLab(data, {}, toCsv([dates[0].replace('LONG', 'UNKNOWN'), ...dates.slice(1)])), /arah harus/);
});
