'use strict';
const fs = require('node:fs');
const path = require('node:path');

const sources = [
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
  'https://latest.currency-api.pages.dev/v1/currencies/eur.json'
];
const held = {
  CLF: 'not supplied',
  ZMK: 'incompatible historical unit',
  ZWL: 'incompatible historical unit'
};
const extraCodes = ['ZWG', 'VED'];
const day = 86400000;
function validateTable(rates) {
  if (Object.keys(rates).length !== 173 || rates.EUR !== 1 ||
      !['USD', 'KRW', 'JPY', 'VND', 'IDR', ...Object.keys(held)].every(code => rates[code]))
    throw Error('Invalid EUR table or currency inventory');
  for (const [code, value] of Object.entries(rates)) {
    if (!/^[A-Z]{3}$/.test(code) || !Number.isFinite(value) || value <= 0)
      throw Error('Invalid rate for ' + code);
  }
}

function snapshot(data, previous, priorDay, now, priorRates = {}) {
  validateTable(previous);
  const {date, eur} = data;
  const utc = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(utc) ||
      new Date(utc).toISOString().slice(0,10) !== date || date < priorDay ||
      utc > now.getTime() || now.getTime() - utc >= 3 * day)
    throw Error('Invalid, old or future source date');
  const legacy = {};
  for (const [code, before] of Object.entries(previous)) {
    const value = held[code] ? before : eur[code.toLowerCase()];
    legacy[code] = value;
    // Block unit changes. Review large moves manually before resuming.
    if (value / before > 1.5 || value / before < 2/3)
      throw Error('Unexpected movement for ' + code);
  }
  validateTable(legacy);
  // Keep the old app's inventory unchanged. Never infer a new unit from an old one.
  const rates = {...legacy};
  for (const code of extraCodes) {
    const value = eur[code.toLowerCase()];
    const before = priorRates[code];
    if (!Number.isFinite(value) || value <= 0 ||
        (before != null && (value / before > 1.5 || value / before < 2/3)))
      throw Error('Invalid or implausible rate for ' + code);
    rates[code] = value;
  }
  return {
    base: 'EUR', asOf: date, fetchedAt: now.toISOString(),
    source: 'https://github.com/fawazahmed0/exchange-api',
    preserved: { lastPublished: '2026-12-10', reasons: held },
    rates
  };
}

async function refresh(dir = __dirname, request = fetch, now = new Date()) {
  const legacy = path.join(dir, 'currencyRates.json');
  const meta = path.join(dir, 'currencyRates.v2.json');
  const previous = JSON.parse(fs.readFileSync(legacy, 'utf8'));
  const prior = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, 'utf8')) : null;
  let result;
  for (const source of sources) {
    try {
      const response = await request(source, {signal: AbortSignal.timeout(15000), redirect: 'error'});
      if (!response.ok) throw Error('HTTP ' + response.status);
      result = snapshot(await response.json(), previous, prior?.asOf ?? '2026-12-10', now, prior?.rates);
      break;
    } catch (error) {
      console.warn(new URL(source).hostname, error.message);
    }
  }
  if (!result) throw Error('No valid source. Keeping published files.');
  const flat = Object.fromEntries(Object.keys(previous).map(code => [code, result.rates[code]]));
  if (prior?.asOf === result.asOf && JSON.stringify(previous) === JSON.stringify(flat)
      && JSON.stringify(prior.rates) === JSON.stringify(result.rates)) return;
  for (const [file, value] of [[legacy, flat], [meta, result]]) {
    fs.writeFileSync(file + '.tmp', JSON.stringify(value, null, 2) + '\n');
  }
  // The workflow only publishes after both renames succeed, in one commit.
  for (const file of [legacy, meta]) fs.renameSync(file + '.tmp', file);
  console.log(result.asOf, '172 current + 3 preserved');
}
module.exports = {snapshot, refresh};
if (require.main === module) refresh().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
