import { MAX_FILE_BYTES } from './data.mjs';

const byId = id => document.getElementById(id);
const moneyFormat = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const percent = value => value === null ? '—' : numberFormat.format(value * 100) + '%';
const decimal = value => value === null ? '—' : value.toFixed(3).replace('.', ',');
const signed = value => (value > 0 ? '+' : '') + percent(value);
const day = value => new Date(value).toISOString().slice(0, 10);
const dateTime = value => new Date(value).toISOString().slice(0, 16).replace('T', ' ');
const series = {
  model: { label: 'AI V2', css: '--gold' },
  legacy: { label: 'AI V1', css: '--violet' },
  trend: { label: 'EMA 8/24', css: '--blue' },
  long: { label: 'Selalu long', css: '--muted' },
  stress: { label: 'AI V2 · biaya 2×', css: '--mint' },
  external: { label: 'CSV pembanding', css: '--red' },
};
const pageSize = 14;
const config = byId('config');
const fileInput = byId('csv-file');
const signalFile = byId('signal-file');
let report;
let page = 0;

function put(id, text) { byId(id).textContent = text; }

function resetOptions(id, choices, selected) {
  const input = byId(id);
  input.replaceChildren(...choices.map(([key, label]) => new Option(label, key)));
  if (choices.some(([key]) => key === selected)) input.value = selected;
}

function cell(text, className) {
  const element = document.createElement('td');
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function row(...values) {
  const element = document.createElement('tr');
  for (const value of values) element.append(value instanceof Node ? value : cell(value));
  return element;
}

function note(text, container) {
  const item = document.createElement('p');
  item.textContent = text;
  container.append(item);
}

function render(next, source) {
  report = { ...next, source };
  page = 0;
  byId('journal-filter').value = 'all';
  const { evaluation, lastReview, strategies } = report;
  const model = strategies.model;
  const currentSeries = Object.entries(series).filter(([key]) => strategies[key]);
  resetOptions('chart-mode', [['all', 'Semua strategi'], ...currentSeries.map(([key, item]) => [key, item.label])], byId('chart-mode').value);
  resetOptions('journal-strategy', currentSeries.filter(([key]) => !['long', 'stress'].includes(key)).map(([key, item]) => [key, item.label]), byId('journal-strategy').value);
  byId('signal-template').disabled = false;
  put('data-badge', source.synthetic ? 'DATA SINTETIS' : source.name);
  put('period', `${report.rows.toLocaleString('id-ID')} candle · Uji ${day(report.testStart)} – ${day(report.testEnd)}`);
  put('net', signed(model.netReturn));
  byId('net').className = model.netReturn < 0 ? 'negative' : model.netReturn > 0 ? 'positive' : '';
  put('drawdown', percent(model.maxDrawdown));
  put('accuracy', percent(evaluation.accuracy));
  put('accuracy-n', `${evaluation.classified} dari ${evaluation.count} candle`);
  put('brier', decimal(evaluation.brier));
  put('brier-reference', `V1 ${decimal(report.directional.legacy.brier)} · Acuan ${decimal(evaluation.priorBrier)}`);
  const difference = model.netReturn - strategies.trend.netReturn;
  const comparison = Math.abs(difference) < .00005
    ? 'Return model dan tren EMA setara pada periode ini.'
    : `Return model ${difference > 0 ? 'di atas' : 'di bawah'} tren EMA sebesar ${numberFormat.format(Math.abs(difference) * 100)} poin persentase.`;
  put('comparison-note', comparison + (model.halted ? ' Simulasi model dihentikan oleh batas drawdown.' : ''));
  const bounds = report.interval;
  put('paired-interval', bounds ? `Interval 90% selisih rata-rata per candle V2 terhadap EMA: ${numberFormat.format(bounds.low * 10000)} hingga ${numberFormat.format(bounds.high * 10000)} bps.` : 'Interval belum tersedia untuk periode ini.');
  const assessmentLabels = { passed: 'Memenuhi kriteria pada sampel ini', review: 'Model belum lolos evaluasi', insufficient: 'Bukti belum cukup' };
  put('assessment-title', assessmentLabels[report.assessment.code]);
  put('assessment-reasons', report.assessment.reasons.join(' ') || 'Model melewati acuan probabilitas dan pengujian biaya, dengan sedikitnya 30 sinyal dan 30 transaksi.');

  byId('comparisons').replaceChildren(...currentSeries.map(([key, { label }]) => {
    const s = strategies[key];
    const directional = report.directional[key];
    const direction = directional?.classified ? `${percent(directional.accuracy)} · ${directional.classified} sinyal` : '—';
    const name = key === 'external' && source.signals ? `${label} · ${source.signals}` : label;
    return row(name + (s.halted ? ' · Batas tercapai' : ''), cell(signed(s.netReturn), s.netReturn < 0 ? 'negative' : 'positive'),
      percent(s.maxDrawdown), s.count, direction, percent(s.winRate), decimal(s.expectancy));
  }));
  put('signal-time', `Candle sinyal ${dateTime(lastReview.time)} UTC`);
  put('signal-direction', lastReview.decision.side === 1 ? 'LONG' : lastReview.decision.side === -1 ? 'SHORT' : 'TUNGGU');
  put('signal-probability', `P(laba bersih ${lastReview.evaluatedSide === 1 ? 'LONG' : 'SHORT'}) ${percent(lastReview.decision.probability)} · Est. ${decimal(lastReview.decision.edge)}R`);
  const direction = lastReview.actual === null ? 'datar' : lastReview.actual ? 'naik' : 'turun';
  put('signal-reason', `${lastReview.decision.reason}. Candle berikutnya ditutup ${direction} terhadap pembukaan.`);
  byId('factors').replaceChildren(...lastReview.factors.map(({ name, score }) => {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    const value = document.createElement('span');
    title.textContent = name;
    value.textContent = (score > 0 ? '+' : '') + decimal(score) + 'R';
    li.append(title, value);
    return li;
  }));
  byId('periods').replaceChildren(...report.periods.map(item => row(
    `${day(item.start)} → ${day(item.end)}`, `${item.classified} / ${item.count}`, percent(item.accuracy), decimal(item.brier),
  )));
  byId('calibration').replaceChildren(...evaluation.bins.filter(item => item.n).map(item => row(
    `${percent(item.from)}–${percent(item.to)}`, item.n, percent(item.forecast), percent(item.observed),
  )));
  if (!evaluation.bins.length) {
    const empty = cell('Tidak ada candle dengan perubahan arah.');
    empty.colSpan = 4;
    byId('calibration').append(row(empty));
  }
  byId('results').hidden = false;
  byId('details').hidden = false;
  drawChart();
  renderJournal();
}

function drawChart() {
  if (!report || byId('results').hidden) return;
  const canvas = byId('equity');
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  const ctx = canvas.getContext('2d');
  const width = rect.width;
  const height = rect.height;
  const pad = { left: 55, right: 15, top: 15, bottom: 28 };
  ctx.scale(scale, scale);
  const style = getComputedStyle(canvas);
  const color = name => style.getPropertyValue(name).trim();
  const selected = byId('chart-mode').value;
  const keys = selected === 'all' ? Object.keys(series).filter(key => report.strategies[key]) : [selected];
  const curves = keys.map(key => report.strategies[key].curve.map(p => p.equity / report.settings.capital - 1));
  const min = Math.min(-.005, ...curves.map(curve => Math.min(...curve)));
  const max = Math.max(.005, ...curves.map(curve => Math.max(...curve)));
  const y = point => pad.top + (max - point) * (height - pad.top - pad.bottom) / (max - min);
  const x = (i, count) => pad.left + i * (width - pad.left - pad.right) / (count - 1);
  ctx.font = '11px monospace';
  ctx.fillStyle = color('--muted');
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const tick = max - i * (max - min) / 4;
    const position = y(tick);
    ctx.beginPath();
    ctx.strokeStyle = color('--stroke');
    ctx.moveTo(pad.left, position);
    ctx.lineTo(width - pad.right, position);
    ctx.stroke();
    ctx.fillText(percent(tick), pad.left - 7, position + 4);
  }
  ctx.textAlign = 'left';
  ctx.fillText(day(report.testStart), pad.left, height - 8);
  ctx.textAlign = 'right';
  ctx.fillText(day(report.testEnd), width - pad.right, height - 8);
  keys.forEach((key, index) => {
    ctx.beginPath();
    ctx.strokeStyle = color(series[key].css);
    ctx.lineWidth = key === 'model' ? 2.2 : 1.4;
    curves[index].forEach((value, i, curve) => {
      if (i === 0) ctx.moveTo(x(i, curve.length), y(value));
      else ctx.lineTo(x(i, curve.length), y(value));
    });
    ctx.stroke();
  });
  byId('legend').replaceChildren(...keys.map(key => {
    const li = document.createElement('li');
    const line = document.createElement('span');
    line.style.setProperty('--series', color(series[key].css));
    li.append(line, series[key].label);
    return li;
  }));
}

function journalSelection() { return report.strategies[byId('journal-strategy').value]; }

function filterTrades() {
  const filter = byId('journal-filter').value;
  return journalSelection().trades.filter(trade => {
    if (filter === 'wins') return trade.net > 0;
    if (filter === 'losses') return trade.net < 0;
    if (filter === 'long' || filter === 'short') return trade.side.toLowerCase() === filter;
    return true;
  });
}

function renderJournal() {
  const filtered = filterTrades();
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  page = Math.min(page, pages - 1);
  const visible = filtered.slice().reverse().slice(page * pageSize, (page + 1) * pageSize);
  put('journal-count', `${filtered.length} transaksi dalam hasil filter · ${journalSelection().count} total`);
  put('page-count', `Halaman ${page + 1} dari ${pages}`);
  byId('prev-page').disabled = page === 0;
  byId('next-page').disabled = page + 1 >= pages;
  byId('csv-export').disabled = !filtered.length;
  const body = byId('journal-rows');
  body.replaceChildren();
  if (!visible.length) {
    const empty = cell('Tidak ada transaksi untuk filter ini.');
    empty.colSpan = 7;
    body.append(row(empty));
  }
  visible.forEach(trade => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Rincian';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', `Rincian transaksi ${dateTime(trade.time)} UTC`);
    const action = cell('');
    action.append(button);
    const line = row(dateTime(trade.time), trade.side, numberFormat.format(trade.entry), numberFormat.format(trade.exit),
      trade.exitReason, cell(moneyFormat.format(trade.net), trade.net < 0 ? 'negative' : 'positive'), action);
    const detail = cell('');
    detail.colSpan = 7;
    const strategy = byId('journal-strategy').value;
    let timing = `Sinyal ${dateTime(trade.signalTime)} UTC`;
    if (strategy === 'model' || strategy === 'legacy') timing += ` · Pelatihan sampai ${dateTime(trade.trainedThrough)} UTC`;
    if (trade.probability !== null) timing += ` · ${strategy === 'model' ? 'P(laba bersih)' : 'P(arah sinyal)'} ${percent(trade.probability)}`;
    if (trade.edge !== null) timing += ` · Est. ${decimal(trade.edge)}R`;
    note(timing, detail);
    note(`Stop ${numberFormat.format(trade.stop)} · Target ${numberFormat.format(trade.target)} · Risiko ${moneyFormat.format(trade.risk)} · Biaya ${moneyFormat.format(trade.fees)} · ${trade.reason}`, detail);
    const audit = row(detail);
    audit.className = 'audit-row';
    audit.hidden = true;
    button.addEventListener('click', () => {
      audit.hidden = !audit.hidden;
      button.setAttribute('aria-expanded', String(!audit.hidden));
    });
    body.append(line, audit);
  });
}

function download(name, contentType, content) {
  const href = URL.createObjectURL(new Blob([content], { type: contentType }));
  const a = document.createElement('a');
  a.download = name;
  a.href = href;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

async function start() {
  const file = fileInput.files[0];
  const signals = signalFile.files[0];
  const status = byId('run-status');
  const error = byId('run-error');
  const run = byId('run');
  const sample = byId('demo');
  const settings = Object.fromEntries([...new FormData(config)].map(([key, value]) => [key, key === 'testFrom' ? value : Number(value)]));
  settings.confidence /= 100;
  status.textContent = 'Menghitung prediksi dan simulasi walk-forward…';
  error.hidden = true;
  byId('results').hidden = true;
  byId('details').hidden = true;
  run.disabled = sample.disabled = fileInput.disabled = signalFile.disabled = byId('clear-signals').disabled = byId('signal-template').disabled = true;
  let worker;
  try {
    if (file && file.size > MAX_FILE_BYTES) throw new Error('Ukuran data melebihi 4 MB.');
    if (signals && signals.size > MAX_FILE_BYTES) throw new Error('CSV sinyal melebihi 4 MB.');
    const [text, signalText] = await Promise.all([file ? file.text() : null, signals?.text()]);
    worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    const result = await new Promise((resolve, reject) => {
      worker.addEventListener('message', event => resolve(event.data), { once: true });
      worker.addEventListener('error', () => reject(new Error('Mesin simulasi gagal dimuat. Muat ulang halaman.')), { once: true });
      worker.postMessage({ text, settings, signals: signalText });
    });
    if (!result.ok) throw new Error(result.message);
    render(result.data, { name: file?.name ?? 'Data sintetis ZEVARO77', synthetic: !file, signals: signals?.name });
    status.textContent = '';
  } catch (failure) {
    status.textContent = '';
    error.textContent = failure instanceof Error ? failure.message : 'Pengujian belum selesai.';
    error.hidden = false;
  } finally {
    worker?.terminate();
    run.disabled = sample.disabled = fileInput.disabled = signalFile.disabled = byId('clear-signals').disabled = false;
  }
}

config.addEventListener('submit', event => {
  event.preventDefault();
  void start();
});
fileInput.addEventListener('change', () => put('source-file', fileInput.files[0]?.name ?? 'Data sintetis · 1.250 candle'));
signalFile.addEventListener('change', () => { byId('clear-signals').hidden = !signalFile.files.length; });
byId('clear-signals').addEventListener('click', () => {
  signalFile.value = '';
  byId('clear-signals').hidden = true;
  config.requestSubmit();
});
byId('demo').addEventListener('click', () => {
  fileInput.value = '';
  signalFile.value = '';
  config.elements.testFrom.value = '';
  byId('clear-signals').hidden = true;
  put('source-file', 'Data sintetis · 1.250 candle');
  config.requestSubmit();
});
byId('chart-mode').addEventListener('change', drawChart);
new ResizeObserver(drawChart).observe(byId('equity'));
byId('journal-filter').addEventListener('change', () => { page = 0; renderJournal(); });
byId('journal-strategy').addEventListener('change', () => { page = 0; renderJournal(); });
byId('prev-page').addEventListener('click', () => { page--; renderJournal(); });
byId('next-page').addEventListener('click', () => { page++; renderJournal(); });
byId('report-export').addEventListener('click', () => download('zevaro77-report.json', 'application/json', JSON.stringify({ version: 2, ...report }, null, 2)));
byId('signal-template').addEventListener('click', () => {
  download('zevaro77-templat-sinyal.csv', 'text/csv;charset=utf-8', ['timestamp,side', ...report.signalTimes.map(time => `${time},`)].join('\r\n'));
});
byId('csv-export').addEventListener('click', () => {
  const trades = filterTrades();
  const fields = ['time', 'signalTime', 'trainedThrough', 'side', 'entry', 'stop', 'target', 'exit', 'quantity', 'net', 'fees', 'risk', 'exitReason', 'probability', 'edge', 'equity'];
  const lines = [fields.join(','), ...trades.map(trade => fields.map(field => '"' + String(trade[field]).replaceAll('"', '""') + '"').join(','))];
  download(`zevaro77-${byId('journal-strategy').value}-trades.csv`, 'text/csv;charset=utf-8', lines.join('\r\n'));
});
void start();
