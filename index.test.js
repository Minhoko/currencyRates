const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {snapshot, refresh} = require('./index');
const old = require('./currencyRates.json');
const eur = Object.fromEntries(Object.entries(old).map(([k,v]) => [k.toLowerCase(), v]));
Object.assign(eur, {zwg: 28.64, ved: 1009.09});
const now = new Date('2026-12-15T09:00:00Z');
const date = '2026-12-14';
const make = input => snapshot(input, old, '2026-12-12', now);

test('exact legacy keys, no crypto additions, three exceptions', () => {
  const {rates} = make({date, eur:{...eur, clf:undefined, zmk:1, zwl:1, xyz:2}});
  assert.deepEqual(rates, {...old, ZWG: eur.zwg, VED: eur.ved});
  assert.equal(rates.ZWL, old.ZWL);
});
test('validate each new unit against its own prior quote', () => {
  for (const key of ['zwg','ved']) {
    for (const value of [0,-1,NaN,Infinity,'1',undefined])
      assert.throws(() => make({date,eur:{...eur,[key]:value}}));
    assert.throws(() => snapshot({date,eur}, old, date, now, {[key.toUpperCase()]:eur[key]*2}));
  }
});
test('reject missing, malformed, implausible, stale and future responses', () => {
  for (const v of [0, -1, NaN, Infinity, undefined, String(eur.usd), eur.usd * 2])
    assert.throws(() => make({date,eur:{...eur,usd:v}}));
  assert.throws(() => make({date,eur:{...eur,eur:1.01}}));
  for (const d of [null, '2026-12-16','2026-12-11','2026-12-12','2026-02-31'])
    assert.throws(() => make({date:d,eur}));
  assert.throws(() => snapshot({date,eur}, old, '2026-12-15', now));
});
test('failed sources preserve disk, fallback works, same data is idempotent', async t => {
  const dir = fs.mkdtempSync(path.join(tmpdir(),'fx-test-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const file = path.join(dir,'currencyRates.json');
  const meta = path.join(dir,'currencyRates.v2.json');
  fs.writeFileSync(file, JSON.stringify(old));
  const fail = () => new Response('offline',{status:503});
  await assert.rejects(refresh(dir, fail, now));
  assert.equal(fs.readFileSync(file,'utf8'),JSON.stringify(old));
  assert.equal(fs.existsSync(meta),false);
  const ok = () => Response.json({date,eur:{...eur,usd:eur.usd*1.01}});
  let calls = 0;
  await refresh(dir, () => ++calls === 1 ? fail() : ok(), now);
  assert.equal(calls,2);
  const first = fs.readFileSync(meta,'utf8');
  const flat = JSON.parse(fs.readFileSync(file));
  assert.equal(Object.keys(flat).length, 173);
  assert.deepEqual(JSON.parse(first).rates,{...flat, ZWG:eur.zwg, VED:eur.ved});
  await refresh(dir,ok,new Date(now.getTime()+12345));
  assert.equal(fs.readFileSync(meta,'utf8'),first);
});
test('published pages must serve both files of the expected revision', async () => {
  const verify = require('./verify-pages');
  const valid = url => Response.json(require('.' + new URL(url).pathname.slice('/currencyRates'.length)));
  await verify(valid);
  await assert.rejects(verify(() => new Response('offline', {status:503})));
  await assert.rejects(verify(url => url.includes('.v2.') ? Response.json({}) : valid(url)));
});
