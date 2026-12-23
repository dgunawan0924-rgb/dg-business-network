import { demoCandles, parseCsv } from './data.mjs';
import { runLab } from './engine.mjs';

self.addEventListener('message', ({ data }) => {
  try {
    const candles = data.text === null ? demoCandles() : parseCsv(data.text);
    self.postMessage({ ok: true, data: runLab(candles, data.settings, data.signals) });
  } catch (error) {
    self.postMessage({ ok: false, message: error instanceof Error ? error.message : 'Simulasi belum selesai.' });
  }
});
