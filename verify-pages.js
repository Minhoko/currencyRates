const assert = require('node:assert/strict');
const {setTimeout: sleep} = require('node:timers/promises');

async function verify(request = fetch) {
  for (const name of ['currencyRates.json', 'currencyRates.v2.json']) {
    const local = require('./' + name);
    const response = await request('https://minhoko.github.io/currencyRates/' + name +
      '?revision=' + process.env.REVISION, {signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw Error(name + ' returned status ' + response.status);
    assert.deepEqual(await response.json(), local, name + ' does not match the published revision');
  }
}
async function main() {
  for (let attempt=0; ; attempt++) {
    try { await verify(); return; }
    catch (e) {
      if (attempt >= 17) throw e;
      console.warn(e.message);
      await sleep(15000);
    }
  }
}
module.exports = verify;
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
