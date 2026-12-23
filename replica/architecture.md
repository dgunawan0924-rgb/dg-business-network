# Architecture

GitHub Pages serves the original HTML, CSS and JavaScript. A dedicated browser worker imports and validates CSV, derives candle features, trains logistic models and runs the simulator. No account, service credentials, outbound data API, database or exchange connection is needed. Imported CSV stays in the browser.

The workspace has two flows on one page. Candle rows feed dated, forward-only predictions. Model signals and baseline signals feed the same simulator, which records risk settings, exits and daily equity. CSV and JSON downloads expose the audit trail. The existing ZEVARO77 section is the public entry point.
