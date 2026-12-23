export const MIN_ROWS = 300;
export const MAX_ROWS = 20_000;
export const MAX_FILE_BYTES = 4_000_000;

function dateValue(value) {
  if (/^\d{10}(?:\d{3})?$/.test(value)) return Number(value) * (value.length === 10 ? 1000 : 1);
  value = value.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, '$1-$2-$3');
  if (!/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return NaN;
  const date = value.slice(0, 10);
  const day = Date.parse(date);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) return NaN;
  if (value.length === 10) return day;
  const stamp = value.replace(' ', 'T');
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(stamp) ? stamp : stamp + 'Z');
}

function cells(line, delimiter) {
  return line.split(delimiter).map(value => value.trim().replace(/^"([^"]*)"$/, '$1'));
}

export function parseCsv(text) {
  if (text.length > MAX_FILE_BYTES) throw new Error('Ukuran data melebihi 4 MB.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter(line => line.trim());
  if (lines.length - 1 < MIN_ROWS || lines.length - 1 > MAX_ROWS) {
    throw new Error(`CSV harus berisi ${MIN_ROWS}–${MAX_ROWS.toLocaleString('id-ID')} candle.`);
  }
  const delimiter = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const columns = cells(lines[0], delimiter).map(value => value.toLowerCase());
  const time = columns.findIndex(name => ['date', 'time', 'datetime', 'timestamp'].includes(name));
  const prices = ['open', 'high', 'low', 'close'].map(name => columns.indexOf(name));
  if (time < 0 || prices.includes(-1)) throw new Error('Kolom wajib: date (atau timestamp), open, high, low, close.');
  let previousTime = -Infinity;
  return lines.slice(1).map((line, i) => {
    const row = cells(line, delimiter);
    const timestamp = dateValue(row[time] ?? '');
    const [open, high, low, close] = prices.map(index => row[index]?.length ? Number(row[index]) : NaN);
    if (!Number.isFinite(timestamp) || timestamp <= previousTime) {
      throw new Error(`Baris ${i + 2}: gunakan tanggal ISO yang unik dan urut dari lama ke baru.`);
    }
    if (![open, high, low, close].every(price => Number.isFinite(price) && price >= 0.000001 && price <= 1e9)
      || high < Math.max(open, close) || low > Math.min(open, close)) {
      throw new Error(`Baris ${i + 2}: harga OHLC tidak valid. Gunakan titik desimal.`);
    }
    previousTime = timestamp;
    return { time: timestamp, open, high, low, close };
  });
}

export function demoCandles() {
  let seed = 11937;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const candles = [];
  let time = Date.UTC(2021, 0, 4);
  let close = 1840;
  for (let i = 0; i < 1250; i++) {
    while ([0, 6].includes(new Date(time).getUTCDay())) time += 86_400_000;
    const open = close * (1 + (random() - 0.5) * .003);
    const drift = .0024 * Math.sin(i / 21) + .0011 * Math.cos(i / 79);
    const shock = (random() + random() - 1) * (.013 + .004 * Math.sin(i / 37));
    close = open * (1 + drift + shock);
    const high = Math.max(open, close) * (1 + random() * .008);
    const low = Math.min(open, close) * (1 - random() * .008);
    candles.push({ time, open, high, low, close });
    time += 86_400_000;
  }
  return candles;
}

export function matchSignals(text, expectedTimes) {
  if (text.length > MAX_FILE_BYTES) throw new Error('CSV sinyal melebihi 4 MB.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter(line => line.trim());
  const delimiter = lines[0]?.includes(';') ? ';' : ',';
  const header = cells(lines[0] ?? '', delimiter).map(value => value.toLowerCase());
  const timeIndex = header.indexOf('timestamp');
  const sideIndex = header.indexOf('side');
  if (timeIndex < 0 || sideIndex < 0) throw new Error('CSV pembanding perlu kolom timestamp,side.');
  if (lines.length !== expectedTimes.length + 1) {
    throw new Error(`CSV pembanding perlu tepat ${expectedTimes.length} baris sinyal untuk periode uji ini.`);
  }
  const result = new Map();
  for (let i = 0; i < expectedTimes.length; i++) {
    const row = cells(lines[i + 1], delimiter);
    if (dateValue(row[timeIndex] ?? '') !== expectedTimes[i]) {
      throw new Error(`CSV pembanding baris ${i + 2}: timestamp tidak cocok dengan templat periode uji.`);
    }
    const type = row[sideIndex]?.toUpperCase();
    const side = type === 'LONG' ? 1 : type === 'SHORT' ? -1 : type === 'FLAT' ? 0 : null;
    if (side === null) throw new Error(`CSV pembanding baris ${i + 2}: arah harus LONG, SHORT atau FLAT.`);
    result.set(expectedTimes[i], side);
  }
  return result;
}
