/** Fit a small regularized model to closed outcomes only. */
export function fitPayoff(rows, strength = .12) {
  const width = rows[0]?.x.length ?? 0;
  const coefficients = Array(width + 1).fill(0);
  if (!rows.length) return coefficients;
  coefficients[0] = rows.reduce((sum, { r }) => sum + r, 0) / rows.length;
  for (let step = 0; step < 45; step++) {
    const gradient = Array(width + 1).fill(0);
    for (const { x, r } of rows) {
      const error = estimatePayoff(coefficients, x) - r;
      gradient[0] += error;
      for (let j = 0; j < width; j++) gradient[j + 1] += error * x[j];
    }
    coefficients[0] -= .16 * gradient[0] / rows.length;
    for (let j = 1; j < coefficients.length; j++) {
      coefficients[j] -= .16 * (gradient[j] / rows.length + strength * coefficients[j]);
    }
  }
  return coefficients;
}

export function estimatePayoff(coefficients, x) {
  return x.reduce((score, value, j) => score + value * (coefficients[j + 1] ?? 0), coefficients[0]);
}

export function pairedInterval(model, baseline) {
  const toReturns = curve => curve.slice(1).map((point, i) => point.equity / curve[i].equity - 1);
  const control = toReturns(baseline);
  const differences = toReturns(model).map((value, i) => value - control[i]);
  if (differences.length < 30) return null;
  // Circular blocks keep nearby sessions together. A fixed seed makes the report reproducible.
  let seed = 770227;
  const random = size => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 * size) | 0;
  const n = differences.length;
  const means = Array.from({ length: 1200 }, () => {
    let sum = 0;
    for (let drawn = 0; drawn < n;) {
      const start = random(n);
      for (let j = 0; j < 10 && drawn < n; j++, drawn++) sum += differences[(start + j) % n];
    }
    return sum / n;
  }).sort((a, b) => a - b);
  return { low: means[60], high: means[1139], observations: n, blockSize: 10 };
}
