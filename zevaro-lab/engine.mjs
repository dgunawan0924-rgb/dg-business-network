import { MIN_ROWS } from './data.mjs';

export const defaults = { capital: 10000, riskPct: 0.5, costBps: 4, confidence: 0.57, maxDrawdownPct: 10 };
const FEATURE_NAMES = ['Tren EMA', 'Momentum 5 candle', 'Posisi dalam rentang', 'Badan candle', 'Tekanan arah', 'Perubahan volatilitas'];
const WARMUP = 48;
const RETRAIN_EVERY = 24;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const sigmoid = value => 1 / (1 + Math.exp(-clamp(value, -30, 30)));
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const date = time => new Date(time).toISOString();
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

function validateSettings(settings) {
  const limits = { capital: [100, 1e7], riskPct: [.1, 2], costBps: [0, 100], confidence: [.52, .8], maxDrawdownPct: [2, 30] };
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (!Number.isFinite(settings[key]) || settings[key] < min || settings[key] > max) {
      throw new Error(`Parameter ${key} di luar batas ${min}–${max}.`);
    }
  }
}

function features(candles) {
  let fast = candles[0].close;
  let slow = fast;
  let atr = candles[0].high - candles[0].low;
  let slowAtr = atr;
  return candles.map((bar, i) => {
    const previousClose = candles[i - 1]?.close ?? bar.open;
    const range = Math.max(bar.high - bar.low, Math.abs(bar.high - previousClose), Math.abs(bar.low - previousClose));
    fast += (bar.close - fast) * 2 / 9;
    slow += (bar.close - slow) * 2 / 25;
    atr += (range - atr) / 14;
    slowAtr += (range - slowAtr) / 44;
    const scale = Math.max(atr, bar.close * 0.00001);
    const trailing = candles.slice(Math.max(0, i - 19), i + 1);
    const high = Math.max(...trailing.map(candle => candle.high));
    const low = Math.min(...trailing.map(candle => candle.low));
    const middle = (high + low) * .5;
    const trend = (fast - slow) / scale;
    const volatility = scale / Math.max(slowAtr, bar.close * 0.00001);
    const pressure = (2 * bar.close - bar.high - bar.low) / Math.max(bar.high - bar.low, scale * .1);
    return {
      atr: scale, trend, volatility,
      x: [
        trend, (bar.close - (candles[i - 5]?.close ?? bar.close)) / scale,
        (bar.close - middle) / Math.max(high - low, scale) * 2,
        (bar.close - bar.open) / scale, pressure, volatility - 1,
      ].map(value => clamp(value, -5, 5)),
    };
  });
}

function train(rows) {
  const prior = (rows.reduce((count, row) => count + row.y, 0) + 1) / (rows.length + 2);
  const bias = Math.log(prior / (1 - prior));
  const weights = new Array(FEATURE_NAMES.length + 1).fill(0);
  weights[0] = bias;
  if (!rows.length) return { weights, prior };
  for (let pass = 0; pass < 35; pass++) {
    const gradient = weights.map(() => 0);
    for (const { x, y } of rows) {
      const error = sigmoid(x.reduce((score, value, j) => score + value * weights[j + 1], weights[0])) - y;
      gradient[0] += error;
      x.forEach((value, feature) => { gradient[feature + 1] += error * value; });
    }
    for (let j = 0; j < weights.length; j++) {
      weights[j] -= .42 * (gradient[j] / rows.length + (j ? .035 * weights[j] : 0));
    }
  }
  return { weights, prior };
}

export function buildPredictions(candles, testStart) {
  const vectors = features(candles);
  let fastModel;
  let slowModel;
  let trainedThrough;
  const predictions = [];
  for (let i = testStart; i < candles.length - 1; i++) {
    if ((i - testStart) % RETRAIN_EVERY === 0) {
      const first = Math.max(WARMUP, i - 420);
      const rows = [];
      // A signal at index j uses candle j + 1 as its label, no later than the current closed candle.
      for (let j = first; j < i; j++) {
        const bar = candles[j + 1];
        if (bar.close !== bar.open) rows.push({ x: vectors[j].x, y: Number(bar.close > bar.open) });
      }
      slowModel = train(rows);
      fastModel = train(rows.slice(-140));
      trainedThrough = candles[i].time;
    }
    const { atr, trend, volatility, x } = vectors[i];
    const slowScore = sigmoid(slowModel.weights[0] + dot(slowModel.weights.slice(1), x));
    const fastScore = sigmoid(fastModel.weights[0] + dot(fastModel.weights.slice(1), x));
    const fastMix = volatility >= 1.15 ? .6 : .35;
    const pUp = slowScore * (1 - fastMix) + fastScore * fastMix;
    const next = candles[i + 1];
    predictions.push({
      signalTime: candles[i].time, trainedThrough, bar: next, atr, trend, volatility, pUp,
      prior: slowModel.prior, disagreement: Math.abs(slowScore - fastScore),
      actual: next.close === next.open ? null : Number(next.close > next.open),
      factors: x.map((value, j) => ({ name: FEATURE_NAMES[j], score: value * (slowModel.weights[j + 1] * (1 - fastMix) + fastModel.weights[j + 1] * fastMix) })),
    });
  }
  return predictions;
}

export function modelDecision(point, confidence) {
  if (point.volatility > 2.2 || point.volatility < .45) return { side: 0, reason: 'Volatilitas di luar rentang model' };
  if (point.disagreement > .18) return { side: 0, reason: 'Model cepat dan lambat berbeda' };
  if (point.pUp >= confidence) return { side: 1, reason: 'Probabilitas naik melewati ambang' };
  if (point.pUp <= 1 - confidence) return { side: -1, reason: 'Probabilitas turun melewati ambang' };
  return { side: 0, reason: 'Probabilitas belum melewati ambang' };
}

export function fillTrade(bar, side, atr, equity, settings) {
  const entry = bar.open;
  const distance = clamp(atr * 1.25, entry * .0001, entry * .15);
  const stop = entry - side * distance;
  const target = entry + side * distance * 1.75;
  const hitStop = side === 1 ? bar.low <= stop : bar.high >= stop;
  const hitTarget = side === 1 ? bar.high >= target : bar.low <= target;
  const exit = hitStop ? stop : hitTarget ? target : bar.close;
  const rate = settings.costBps / 10000;
  const unitRisk = distance + (entry + stop) * rate;
  const quantity = Math.min(equity * settings.riskPct / 100 / unitRisk, equity / entry);
  const fees = (entry + exit) * rate * quantity;
  const net = (exit - entry) * side * quantity - fees;
  return {
    entry, stop, target, exit, quantity, net, fees, risk: unitRisk * quantity,
    exitReason: hitStop && hitTarget ? 'Stop (dua batas tersentuh)' : hitStop ? 'Stop' : hitTarget ? 'Target' : 'Tutup candle',
  };
}

function simulate(predictions, decide, settings, keepTrades = false) {
  let equity = settings.capital;
  let peak = equity;
  let maxDrawdown = 0;
  let halted = false;
  let count = 0;
  let wins = 0;
  let netWins = 0;
  let netLosses = 0;
  let fees = 0;
  let rSum = 0;
  const trades = [];
  const start = predictions[0].signalTime;
  const curve = [{ time: start, equity }];
  for (const point of predictions) {
    const decision = decide(point);
    if (!halted && decision.side) {
      const trade = fillTrade(point.bar, decision.side, point.atr, equity, settings);
      equity += trade.net;
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, (peak - equity) / peak);
      halted = maxDrawdown >= settings.maxDrawdownPct / 100;
      count++;
      fees += trade.fees;
      rSum += trade.net / trade.risk;
      if (trade.net > 0) { wins++; netWins += trade.net; }
      if (trade.net < 0) netLosses -= trade.net;
      if (keepTrades) {
        trades.push({ ...trade, time: date(point.bar.time), signalTime: date(point.signalTime), trainedThrough: date(point.trainedThrough),
          side: decision.side === 1 ? 'LONG' : 'SHORT', probability: point.pUp, reason: decision.reason, equity });
      }
    }
    curve.push({ time: point.bar.time, equity });
  }
  return {
    netReturn: equity / settings.capital - 1, maxDrawdown, count, winRate: count ? wins / count : null,
    profitFactor: netLosses ? netWins / netLosses : null, expectancy: count ? rSum / count : null,
    fees, halted, curve, trades,
  };
}

function evaluate(predictions, confidence) {
  const known = predictions.filter(point => point.actual !== null);
  const active = known.filter(point => modelDecision(point, confidence).side);
  if (!known.length) return { count: 0, classified: 0, accuracy: null, brier: null, priorBrier: null, coverage: null, bins: [] };
  return {
    count: known.length,
    classified: active.length,
    accuracy: active.length ? average(active.map(point => Number((point.pUp >= .5) === Boolean(point.actual)))) : null,
    brier: average(known.map(point => (point.pUp - point.actual) ** 2)),
    priorBrier: average(known.map(point => (point.prior - point.actual) ** 2)),
    coverage: active.length / known.length,
    bins: Array.from({ length: 5 }, (_, i) => {
      const sample = known.filter(point => Math.min(4, Math.floor(point.pUp * 5)) === i);
      return { from: i / 5, to: (i + 1) / 5, n: sample.length,
        forecast: sample.length ? average(sample.map(point => point.pUp)) : null,
        observed: sample.length ? average(sample.map(point => point.actual)) : null };
    }),
  };
}

export function assessment(evaluation, model, trend, stress) {
  if (evaluation.classified < 30 || model.count < 30) {
    return { code: 'insufficient', reasons: ['Sampel sinyal dan transaksi simulasi perlu mencapai minimal 30 masing-masing.'] };
  }
  const reasons = [];
  if (evaluation.brier >= evaluation.priorBrier) reasons.push('Brier model belum mengalahkan acuan historis.');
  if (model.netReturn < trend.netReturn) reasons.push('Return bersih di bawah tren EMA.');
  if (model.netReturn <= 0 || stress.netReturn <= 0) reasons.push('Return bersih tidak positif pada biaya dasar atau biaya 2×.');
  if (model.halted || stress.halted) reasons.push('Batas drawdown tercapai.');
  return { code: reasons.length ? 'review' : 'passed', reasons };
}

export function runLab(candles, input = {}) {
  if (candles.length < MIN_ROWS) throw new Error(`Diperlukan setidaknya ${MIN_ROWS} candle.`);
  const settings = { ...defaults, ...input };
  validateSettings(settings);
  const split = Math.floor(candles.length * .55);
  const predictions = buildPredictions(candles, split);
  const model = point => modelDecision(point, settings.confidence);
  const trend = point => ({ side: Math.abs(point.trend) > .18 ? Math.sign(point.trend) : 0 });
  const alwaysLong = () => ({ side: 1 });
  const stressSettings = { ...settings, costBps: settings.costBps * 2 };
  const evaluation = evaluate(predictions, settings.confidence);
  const latest = predictions.at(-1);
  const periods = Array.from({ length: 3 }, (_, i) => {
    const from = Math.floor(i * predictions.length / 3);
    const to = Math.floor((i + 1) * predictions.length / 3);
    const slice = predictions.slice(from, to);
    const metrics = evaluate(slice, settings.confidence);
    return { ...metrics, start: date(slice[0].bar.time), end: date(slice.at(-1).bar.time) };
  });
  const strategies = {
    model: simulate(predictions, model, settings, true),
    trend: simulate(predictions, trend, settings),
    long: simulate(predictions, alwaysLong, settings),
    stress: simulate(predictions, model, stressSettings),
  };
  return {
    settings, testStart: date(predictions[0].bar.time), testEnd: date(latest.bar.time), rows: candles.length, warmupRows: split + 1,
    evaluation, periods,
    lastReview: { time: date(latest.signalTime), outcomeTime: date(latest.bar.time), actual: latest.actual, pUp: latest.pUp,
      factors: latest.factors.sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 3),
      decision: model(latest), volatility: latest.volatility, disagreement: latest.disagreement },
    strategies, assessment: assessment(evaluation, strategies.model, strategies.trend, strategies.stress),
  };
}
